param(
  [ValidateSet("deploy", "update", "rollback", "status")]
  [string]$Action = "update",

  [string]$ServerHost = "191.215.59.33",
  [string]$User = "root",
  [string]$AppDir = "/opt/servicechai",
  [string]$Branch = "main",
  [string]$RepoRawBase = "https://raw.githubusercontent.com/bibek-totol/job-task-servicecai-vesion-2-/main"
)

$ErrorActionPreference = "Stop"
$target = "$User@$ServerHost"

switch ($Action) {
  "deploy" {
    ssh -t $target "BRANCH='$Branch' APP_DIR='$AppDir' bash -c 'curl -fsSL $RepoRawBase/scripts/deploy.sh | bash'"
  }
  "update" {
    ssh -t $target "cd '$AppDir' && bash scripts/update.sh --branch '$Branch'"
  }
  "rollback" {
    ssh -t $target "cd '$AppDir' && bash scripts/rollback.sh"
  }
  "status" {
    ssh $target "cd '$AppDir' && echo 'Active slot:' && cat .deploy/active-slot && echo '' && cat .deploy/slots.env && echo '' && docker ps --filter 'name=servicechai' && SLOT=`$(tr -d '[:space:]' < .deploy/active-slot) && echo '' && echo 'Storage counts (active container):' && docker exec servicechai-app-`$SLOT sh -c 'echo CVs: `$(ls -1 /app/data/cvs/*.pdf 2>/dev/null | wc -l); echo RFPs: `$(ls -1 /app/data/rfps/*.pdf 2>/dev/null | wc -l); echo Queue pending: `$(ls -1 /app/data/queue/*.json 2>/dev/null | wc -l); echo Queue failed: `$(ls -1 /app/data/queue/failed/*.json 2>/dev/null | wc -l)'"
  }
}

