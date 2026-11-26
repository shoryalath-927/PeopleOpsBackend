#!/bin/sh
# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing,
# software distributed under the License is distributed on an
# "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
# KIND, either express or implied.  See the License for the
# specific language governing permissions and limitations
# under the License.

set -e

# OS specific support.
cygwin=false
darwin=false
mingw=false
msys=false
case "$(uname)" in
  CYGWIN*)  cygwin=true  ;;
  Darwin*)  darwin=true  ;;
  MINGW*)   mingw=true   ;;
  MSYS*)    msys=true    ;;
esac

# Determine the project base directory
SCRIPT="$0"
while [ -h "$SCRIPT" ]; do
  ls_out=$(ls -ld "$SCRIPT")
  link=$(expr "$ls_out" : '.*-> \(.*\)$')
  if expr "$link" : '/.*' > /dev/null; then
    SCRIPT="$link"
  else
    SCRIPT=$(dirname "$SCRIPT")/"$link"
  fi
done
BASE_DIR=$(cd "$(dirname "$SCRIPT")" && pwd)

# Read wrapper properties
MAVEN_WRAPPER_PROPERTIES="$BASE_DIR/.mvn/wrapper/maven-wrapper.properties"
if [ -f "$MAVEN_WRAPPER_PROPERTIES" ]; then
  DISTRIBUTION_URL=$(grep "^distributionUrl=" "$MAVEN_WRAPPER_PROPERTIES" | tail -1 | cut -d '=' -f 2-)
else
  echo "ERROR: $MAVEN_WRAPPER_PROPERTIES not found." >&2
  exit 1
fi

# Derive local cache path
# e.g. apache-maven-3.9.9-bin.zip  →  dir=apache-maven-3.9.9-bin, install=apache-maven-3.9.9
DISTRIBUTION_FILENAME=$(basename "$DISTRIBUTION_URL")
DISTRIBUTION_DIR_NAME="${DISTRIBUTION_FILENAME%.zip}"
DIST_CACHE_DIR="$HOME/.m2/wrapper/dists/$DISTRIBUTION_DIR_NAME"
# The zip extracts to a subdirectory without the "-bin" suffix
MAVEN_INSTALL_NAME="${DISTRIBUTION_DIR_NAME%-bin}"
MAVEN_HOME="$DIST_CACHE_DIR/$MAVEN_INSTALL_NAME"

# Download and extract Maven if not already cached
if [ ! -x "$MAVEN_HOME/bin/mvn" ]; then
  mkdir -p "$DIST_CACHE_DIR"
  TMP_DIR=$(mktemp -d)
  TMP_ZIP="$TMP_DIR/$DISTRIBUTION_FILENAME"

  echo "Downloading Apache Maven from $DISTRIBUTION_URL"
  echo "This is a one-time download; future runs will use the cached copy."

  if command -v curl > /dev/null 2>&1; then
    curl --fail --silent --show-error --location -o "$TMP_ZIP" "$DISTRIBUTION_URL"
  elif command -v wget > /dev/null 2>&1; then
    wget --quiet -O "$TMP_ZIP" "$DISTRIBUTION_URL"
  else
    echo "ERROR: curl or wget is required to download Maven." >&2
    exit 1
  fi

  unzip -q "$TMP_ZIP" -d "$DIST_CACHE_DIR"
  rm -rf "$TMP_DIR"
fi

# Execute Maven
exec "$MAVEN_HOME/bin/mvn" "$@"
