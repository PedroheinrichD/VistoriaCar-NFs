# Confirma a janela "Selecione um certificado" do Chrome aberto pelo NotaFlow.
# O Chrome ja abre a janela com o primeiro certificado marcado; aqui so o OK e acionado.
# Saida: 0 = confirmado, 2 = a janela nao apareceu ou nao respondeu no prazo.
param(
  [Parameter(Mandatory = $true)][int]$ParentProcessId,
  [Parameter(Mandatory = $true)][string]$HostName,
  [int]$TimeoutSeconds = 30
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes

$Automation = [System.Windows.Automation.AutomationElement]
$Scope = [System.Windows.Automation.TreeScope]
$dialogTitles = @("Selecione um certificado", "Select a certificate")

function New-Condition($property, $value) {
  New-Object System.Windows.Automation.PropertyCondition($property, $value)
}

function Find-CertificateDialog([int]$chromeProcessId) {
  $windows = $Automation::RootElement.FindAll($Scope::Children, (New-Condition $Automation::ProcessIdProperty $chromeProcessId))
  foreach ($window in $windows) {
    foreach ($title in $dialogTitles) {
      $dialog = $window.FindFirst($Scope::Subtree, (New-Condition $Automation::NameProperty $title))
      if (-not $dialog) { continue }

      # Confere se o pedido de certificado veio mesmo do portal.
      foreach ($element in $dialog.FindAll($Scope::Subtree, [System.Windows.Automation.Condition]::TrueCondition)) {
        if ($element.Current.Name -like "*$HostName*") { return $dialog }
      }
    }
  }
  return $null
}

$okCondition = New-Object System.Windows.Automation.AndCondition(
  (New-Condition $Automation::ControlTypeProperty ([System.Windows.Automation.ControlType]::Button)),
  (New-Condition $Automation::NameProperty "OK")
)
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$confirmed = $false

while ((Get-Date) -lt $deadline) {
  $dialog = $null
  try {
    # Somente o Chrome iniciado por este programa, nunca outras janelas do usuario.
    $chromeProcesses = Get-CimInstance Win32_Process -Filter "Name='chrome.exe' AND ParentProcessId=$ParentProcessId"
    foreach ($chrome in $chromeProcesses) {
      $dialog = Find-CertificateDialog $chrome.ProcessId
      if ($dialog) { break }
    }

    if ($dialog) {
      # O Chrome ignora cliques logo que a janela aparece.
      Start-Sleep -Milliseconds 800
      $okButton = $dialog.FindFirst($Scope::Descendants, $okCondition)
      if ($okButton) {
        $okButton.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        $confirmed = $true
      }
    } elseif ($confirmed) {
      exit 0
    }
  } catch [System.Windows.Automation.ElementNotAvailableException] {
    # A janela fechou durante a leitura; a proxima volta confirma.
  }
  Start-Sleep -Milliseconds 300
}

exit 2
