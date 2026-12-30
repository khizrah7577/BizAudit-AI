# The browser service: Lighthouse, axe-core and layout checks. Uses the Chrome or Edge you already have.
. "$PSScriptRoot\env.ps1"
Set-Location "$Root\lab"
node server.js
