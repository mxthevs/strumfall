# Copies bytes between stdin/stdout and a TCP port on the Windows loopback address.
param([Parameter(Mandatory)][int]$Port)
$ErrorActionPreference = 'Stop'
$client = [Net.Sockets.TcpClient]::new('127.0.0.1', $Port)
$client.NoDelay = $true
$net = $client.GetStream()
$up = [Console]::OpenStandardInput().CopyToAsync($net)
$out = [Console]::OpenStandardOutput()
$buffer = [byte[]]::new(65536)
while (($n = $net.Read($buffer, 0, $buffer.Length)) -gt 0) { $out.Write($buffer, 0, $n); $out.Flush() }
$client.Close()
