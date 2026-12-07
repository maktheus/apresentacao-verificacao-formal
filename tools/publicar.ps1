$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
Set-Location (Split-Path $PSScriptRoot)
gh auth status 2>$null
if (-not $?) { gh auth login --hostname github.com --git-protocol https --web --scopes "repo,workflow" }
gh auth setup-git
$repo = 'maktheus/apresentacao-verificacao-formal'
gh repo view $repo 2>$null | Out-Null
if (-not $?) { gh repo create $repo --public --description 'Verificação formal de LLMs em supervisão de planta' }
git remote remove origin 2>$null
git remote add origin "https://github.com/$repo.git"
git fetch origin 2>$null
git push -u origin main
if (-not $?) { git pull --rebase --allow-unrelated-histories -X ours origin main; git push -u origin main }
gh api -X POST "repos/$repo/pages" -f "source[branch]=main" -f "source[path]=/" 2>$null
gh api -X PUT "repos/$repo/pages" -f "source[branch]=main" -f "source[path]=/" 2>$null
gh api "repos/$repo/pages" --jq .html_url
