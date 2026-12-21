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
    ssh $target "cd '$AppDir' && echo 'Active slot:' && cat .deploy/active-slot && echo '' && cat .deploy/slots.env && echo '' && docker ps --filter 'name=servicechai'"
  }
}

