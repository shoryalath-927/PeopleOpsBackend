@echo off
rem Licensed to the Apache Software Foundation (ASF) under one
rem or more contributor license agreements.
rem Apache Maven Wrapper script for Windows.

setlocal enableextensions enabledelayedexpansion

set "BASEDIR=%~dp0"
set "MAVEN_WRAPPER_PROPERTIES=%BASEDIR%.mvn\wrapper\maven-wrapper.properties"

if not exist "%MAVEN_WRAPPER_PROPERTIES%" (
  echo ERROR: Cannot find %MAVEN_WRAPPER_PROPERTIES%
  exit /b 1
)

for /f "tokens=1,* delims==" %%a in ('findstr /b "distributionUrl" "%MAVEN_WRAPPER_PROPERTIES%"') do (
  set "DISTRIBUTION_URL=%%b"
)

for %%F in ("%DISTRIBUTION_URL%") do set "DISTRIBUTION_FILENAME=%%~nxF"
set "DISTRIBUTION_DIR_NAME=%DISTRIBUTION_FILENAME:.zip=%"
set "DIST_CACHE_DIR=%USERPROFILE%\.m2\wrapper\dists\%DISTRIBUTION_DIR_NAME%"
set "MAVEN_HOME=%DIST_CACHE_DIR%\%DISTRIBUTION_DIR_NAME%"

if not exist "%MAVEN_HOME%\bin\mvn.cmd" (
  if not exist "%DIST_CACHE_DIR%" mkdir "%DIST_CACHE_DIR%"
  echo Downloading Apache Maven from %DISTRIBUTION_URL%
  echo This is a one-time download.
  powershell -Command ^
    "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12;" ^
    "$wc = New-Object System.Net.WebClient;" ^
    "$wc.DownloadFile('%DISTRIBUTION_URL%', '%DIST_CACHE_DIR%\%DISTRIBUTION_FILENAME%')"
  powershell -Command ^
    "Expand-Archive -Path '%DIST_CACHE_DIR%\%DISTRIBUTION_FILENAME%' -DestinationPath '%DIST_CACHE_DIR%' -Force"
  del "%DIST_CACHE_DIR%\%DISTRIBUTION_FILENAME%"
)

"%MAVEN_HOME%\bin\mvn.cmd" %*
