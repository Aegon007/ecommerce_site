#!/usr/bin/env bash
set -euo pipefail
umask 077

service=apex-goods.service

fail() {
    printf 'Error: %s\n' "$*" >&2
    exit 1
}

if [[ ${1:-} == --help || ${1:-} == -h ]]; then
    printf 'Usage: bash deploy/update-linux.sh\nRun in the Git checkout used by apex-goods.service. Updates main from origin/main.\n'
    exit 0
fi
[[ $# -eq 0 ]] || fail 'Run without arguments, or use --help.'
[[ $(uname -s) == Linux && $EUID -ne 0 ]] || fail 'Run on the Linux server as the SSH account that owns the repository, without sudo.'

for required in git npm sudo systemctl flock ss curl find realpath; do
    command -v "$required" >/dev/null || fail "Missing command: $required"
done

cd -- "$(git rev-parse --show-toplevel)"
app_dir=$(pwd -P)
git_dir=$(git rev-parse --absolute-git-dir)
exec 9>"$git_dir/freeflyice-update.lock"
flock -n 9 || fail 'An update is already running for this checkout.'

service_dir=$(systemctl show "$service" -p WorkingDirectory --value)
[[ -n $service_dir && $(realpath -e -- "$service_dir") == "$app_dir" ]] ||
    fail "Use the checkout in the service WorkingDirectory: ${service_dir:-unknown}"
[[ $(git branch --show-current) == main ]] || fail 'The production checkout must be on main.'
worktree_status=$(git status --porcelain --untracked-files=normal)
[[ -z $worktree_status ]] || fail 'The checkout has local changes. Run git status --short and save the changes before updating.'
[[ -f .env && ! -L .env && -z $(git ls-files -- .env) ]] || fail 'Keep the existing server .env as an untracked regular file.'
[[ -f src/backup-db.js && -d node_modules && ! -L node_modules ]] || fail 'The current checkout needs its backup script and installed dependencies.'

previous=$(git rev-parse HEAD)
printf 'Fetching origin/main (current code: %s)...\n' "$previous"
git fetch --no-tags origin main ||
    fail 'Cannot read origin/main. Check origin and configure the GitHub deploy key described in README before retrying.'
target=$(git rev-parse 'FETCH_HEAD^{commit}')
git merge-base --is-ancestor "$previous" "$target" || fail 'origin/main cannot fast-forward this checkout.'
protected_files=$(git ls-tree --name-only "$target" -- .env data node_modules)
[[ -z $protected_files ]] ||
    fail 'The incoming commit tracks server configuration, data or installed dependencies.'

service_user=$(systemctl show "$service" -p User --value)
service_group=$(systemctl show "$service" -p Group --value)
[[ -n $service_user && $(id -u "$service_user") -ne 0 ]] || fail 'The service must run as a dedicated non-root user.'
as_service=(sudo -u "$service_user")
[[ -z $service_group ]] || as_service+=(-g "$service_group")
pid=$(systemctl show "$service" -p MainPID --value)
[[ $pid =~ ^[1-9][0-9]*$ ]] || fail "Start the current $service and verify it is healthy first."
node_bin=$(sudo readlink -f -- "/proc/$pid/exe")

# Read only the relevant systemd overrides, then let Node parse .env as the app does.
settings=$(sudo awk 'BEGIN { RS = "\0" } /^(DB_PATH|PORT|APP_ORIGIN|NODE_ENV)=/ { printf "%s%c", $0, 0 }' "/proc/$pid/environ" |
    "${as_service[@]}" env -i "$node_bin" --no-warnings -e '
const fs = require("node:fs");
const path = require("node:path");
try {
    require("node:sqlite");
    for (const entry of fs.readFileSync(0, "utf8").split("\0").filter(Boolean)) {
        const separator = entry.indexOf("=");
        process.env[entry.slice(0, separator)] = entry.slice(separator + 1);
    }
    const { appOrigin, root } = require("./src/config");
    const port = Number(process.env.PORT || 3000);
    const dbPath = path.resolve(root, process.env.DB_PATH || "data/ecommerce.db");
    if (!appOrigin?.startsWith("https://") || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("Configure the current HTTPS APP_ORIGIN and PORT first.");
    }
    const stat = fs.statSync(dbPath);
    const realDbPath = fs.realpathSync(dbPath);
    if (!stat.isFile() || !stat.size || /[\r\n]/.test(dbPath + realDbPath)) {
        throw new Error("DB_PATH must point to an existing, non-empty database file.");
    }
    console.log([port, appOrigin, dbPath, realDbPath].join("\n"));
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
') || fail 'Could not read the current service configuration.'
mapfile -t config <<< "$settings"
port=${config[0]}
public_origin=${config[1]}
db_path=${config[2]}
for database in "$db_path" "${config[3]}"; do
    [[ $database != "$app_dir/node_modules/"* ]] || fail 'Keep the database outside node_modules.'
    if [[ $database == "$app_dir/"* ]]; then
        relative_db=${database#"$app_dir/"}
        tracked_database=$(git ls-files -- "$relative_db" "$relative_db-wal" "$relative_db-shm" "$relative_db-journal")
        [[ -z $tracked_database ]] || fail 'Keep the database outside tracked files.'
    fi
done

check_health() {
    curl --noproxy '*' --fail --silent --show-error --max-time 4 -H 'Cache-Control: no-cache' "$1" |
        "$node_bin" -e '
try {
    const result = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    if (result.status !== "healthy" || result.database !== "connected") process.exitCode = 1;
} catch {
    process.exitCode = 1;
}'
}

local_health() {
    local main_pid listeners database_fd
    main_pid=$(systemctl show "$service" -p MainPID --value) || return 1
    [[ $main_pid =~ ^[1-9][0-9]*$ ]] || return 1
    listeners=$(sudo ss -H -ltnp "sport = :$port") || return 1
    [[ $listeners == *"pid=$main_pid,"* ]] || return 1
    database_fd=$(sudo find -L "/proc/$main_pid/fd" -maxdepth 1 -samefile "$db_path" -print -quit) || return 1
    [[ -n $database_fd ]] && check_health "http://127.0.0.1:$port/api/health"
}

public_health() {
    check_health "$public_origin/api/health?update_check=$(date +%s%N)"
}

# Read the response body: a HEAD request can succeed even when a static file is unreadable.
check_pages() {
    local origin=$1 route
    for route in / /css/styles.css /css/storefront.css /js/site-settings.js; do
        if ! curl --noproxy '*' --fail --silent --show-error --max-time 8 \
            --output /dev/null "$origin$route"; then
            printf 'Page or asset check failed: %s%s\n' "$origin" "$route" >&2
            return 1
        fi
    done
}

local_pages() { check_pages "http://127.0.0.1:$port"; }
public_pages() { check_pages "$public_origin"; }

wait_for_health() {
    local attempt
    for ((attempt = 1; attempt <= 12; attempt++)); do
        if "$1"; then return 0; fi
        sleep 1
    done
    return 1
}

local_health || fail "The current service failed its local check. Verify port $port and DB_PATH ($db_path)."
public_health || fail "The existing public HTTPS check failed: $public_origin/api/health"
if [[ $target == "$previous" ]]; then
    local_pages && public_pages || fail 'Code is already current, but a page or asset is unavailable. Check file permissions and proxy logs.'
    printf 'Already up to date (%s). Local and public page checks passed.\n' "$previous"
    printf 'No restart was performed. If you ran git pull manually, follow the README manual-update steps to install dependencies and restart.\n'
    exit 0
fi

printf 'Backing up %s before updating from %s to %s\n' "$db_path" "$previous" "$target"
backup_root=/var/lib/apex-goods/backups
"${as_service[@]}" install -d -m 700 "$backup_root"
backup_dir=$("${as_service[@]}" mktemp -d "$backup_root/before-update.XXXXXXXX")
"${as_service[@]}" install -m 600 .env "$backup_dir/.env"
"${as_service[@]}" env -i DB_PATH="$db_path" APP_ORIGIN="$public_origin" \
    "$node_bin" src/backup-db.js "$backup_dir/site.db"
"${as_service[@]}" test -s "$backup_dir/site.db"
printf '%s\n' "$previous" | "${as_service[@]}" tee "$backup_dir/code-version.txt" >/dev/null
printf 'Backup saved at %s\n' "$backup_dir"

dependency_changes=$(git diff --name-only "$previous" "$target" -- package.json package-lock.json .npmrc)
dependency_backup=''
phase='stopping the old service'

rollback() {
    local update_status=$?
    trap - EXIT
    trap '' INT TERM HUP
    set +e
    printf 'Update failed while %s. Restoring code at %s.\n' "$phase" "$previous" >&2
    if sudo systemctl stop "$service" &&
        (umask 022; git checkout --no-overwrite-ignore -B main "$previous") &&
        restore_dependencies &&
        sudo systemctl reset-failed "$service" &&
        sudo systemctl start "$service" &&
        wait_for_health local_health && wait_for_health local_pages; then
        printf 'Previous code restored. Local health and page checks passed.\n' >&2
        if wait_for_health public_health && wait_for_health public_pages; then
            printf 'Public HTTPS and page checks passed after rollback.\n' >&2
        else
            printf 'Public HTTPS or page checks still fail at %s. Check Caddy/Cloudflare as well as the service logs.\n' "$public_origin" >&2
        fi
        if [[ -n $dependency_backup ]]; then rm -rf -- "$dependency_backup"; fi
    else
        printf 'Automatic recovery did not complete. Inspect the service and Git checkout.\n' >&2
        if [[ -n $dependency_backup ]]; then
            printf 'Dependency recovery directory: %s\n' "$dependency_backup" >&2
        fi
    fi
    printf 'Backup: %s\nLogs: sudo journalctl -u %s -n 100 --no-pager\n' "$backup_dir" "$service" >&2
    exit "$update_status"
}

restore_dependencies() {
    [[ -n $dependency_backup && -d $dependency_backup/previous ]] || return 0
    if [[ -e node_modules || -L node_modules ]]; then
        mv -T -- node_modules "$dependency_backup/failed" || return 1
    fi
    mv -T -- "$dependency_backup/previous" node_modules
}

# Recheck after the backup in case someone edited this checkout during preparation.
worktree_status=$(git status --porcelain --untracked-files=normal)
[[ $(git branch --show-current) == main && $(git rev-parse HEAD) == "$previous" && -z $worktree_status ]] ||
    fail 'The checkout changed during preparation. Review it before retrying.'
trap rollback EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

sudo systemctl stop "$service"
phase='applying the fast-forward update'
# Git and npm create code for a different service account to read. Keep the
# restrictive default umask for backups, but use normal code permissions here
# and when checking out the previous commit during rollback.
(umask 022; git merge --ff-only --no-overwrite-ignore "$target")
if [[ -n $dependency_changes ]]; then
    phase='installing dependencies'
    dependency_backup=$(mktemp -d "$git_dir/freeflyice-dependencies.XXXXXXXX")
    mv -T -- node_modules "$dependency_backup/previous"
    (umask 022; PATH="$(dirname -- "$node_bin"):$PATH" npm ci --omit=dev --ignore-scripts)
fi
phase='starting the new service'
sudo systemctl start "$service"
phase='checking the local application'
wait_for_health local_health || fail "Check http://127.0.0.1:$port/api/health"
phase='checking local pages and assets'
wait_for_health local_pages || fail "Local page check failed. Inspect code permissions and the $service logs."
phase='checking public HTTPS'
wait_for_health public_health || fail "Check $public_origin/api/health"
phase='checking public pages and assets'
wait_for_health public_pages || fail "Public page check failed at $public_origin. Inspect Caddy and Cloudflare."

trap - EXIT INT TERM HUP
if [[ -n $dependency_backup ]]; then
    rm -rf -- "$dependency_backup" || printf 'Could not clean up temporary dependencies: %s\n' "$dependency_backup" >&2
fi
printf 'Updated to %s. Local and public HTTPS checks passed, including the homepage, CSS and JavaScript.\n' "$target"
