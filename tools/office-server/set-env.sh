#!/bin/bash
# Set the studio admin (ACCESS_ADMIN) for the office server: writes it to this Mac's .env, copies
# .env to the server and restarts it. The admin is the one account that approves people under
# Access; without it the office server's studios open for nobody ("No projects for your role").
#   bash tools/office-server/set-env.sh someone@providentestate.com
cd "$(dirname "$0")/../.." || exit 1
[ -f .env ] || { echo "No .env here ($(pwd))"; exit 1; }
ADMIN="$1"
[ -n "$ADMIN" ] || { printf "The admin's @providentestate.com email: "; IFS= read -r ADMIN; }
ADMIN="$ADMIN" python3 -I - <<'EOF' || exit 1
import os, re
p = '.env'
t = open(p, encoding='utf-8').read().split('\n')
a = os.environ['ADMIN'].strip().strip('"\'').lower()
if not re.match(r'^[^@\s]+@providentestate\.com$', a):
    raise SystemExit('The admin must be one @providentestate.com address. Nothing written.')
if a.split('@')[0] in ('admin_email', 'someone', 'your.name', 'yourname', 'name', 'email'):
    raise SystemExit('That is the placeholder. Type the admin\'s real address in its place. Nothing written.')
for i, l in enumerate(t):
    if l.startswith('ACCESS_ADMIN='):
        t[i] = 'ACCESS_ADMIN=' + a
        break
else:
    t.append('ACCESS_ADMIN=' + a)
open(p + '.tmp', 'w', encoding='utf-8').write('\n'.join(t))
os.chmod(p + '.tmp', 0o600)
os.replace(p + '.tmp', p)
print('ACCESS_ADMIN written to .env')
EOF
SRV=$(grep -E '^SERVER_CONNECTION=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'' | sed -E 's/^ *(ssh|scp) +//; s/ //g')
[ -n "$SRV" ] || { echo "No SERVER_CONNECTION in .env: copy .env to the server by hand."; exit 1; }
scp -q -p .env "$SRV:Provident-Design-Studio/.env" || { echo "Could not copy .env to the server."; exit 1; }
ssh "$SRV" 'chmod 600 ~/Provident-Design-Studio/.env; ~/pds-deploy/pds-studio restart-server >/dev/null 2>&1 9>&-; sleep 2; curl -s "http://127.0.0.1:8800/api/share?op=accstatus"; echo' </dev/null
echo 'Done when the line above says "on":true.'
