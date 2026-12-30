#!/bin/bash
set -euo pipefail

# FrameProof EC2 User Data bootstrap script (Ubuntu 24.04 LTS)
# Installs Apache (apache2), deploys FrameProof from Git, and writes server-info.json via IMDSv2.

REPO_URL="https://github.com/jashswl-design/frameproof.git"
BRANCH="dev0.1"
WEB_ROOT="/var/www/html"
TMP_DIR="/tmp/frameproof"

# Optional Phase 3 values — fill in as each AWS assignment is completed
ALB_DNS=""
GATEWAY_INFO=""
S3_MEDIA_BUCKET=""
S3_REPORTS_BUCKET=""
THUMBNAIL_LAMBDA=""
AUDIT_EC2_INVENTORY=""
AUDIT_UNATTACHED_EBS=""
AUDIT_SG=""

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y apache2 git curl

# Fetch FrameProof source from GitHub
rm -rf "$TMP_DIR"
git clone --branch "$BRANCH" --depth 1 "$REPO_URL" "$TMP_DIR"

rm -rf "${WEB_ROOT:?}"/*
cp -r "$TMP_DIR/index.html" "$TMP_DIR/css" "$TMP_DIR/js" "$TMP_DIR/assets" "$WEB_ROOT/"
APP_VERSION="$(git -C "$TMP_DIR" rev-parse --short HEAD 2>/dev/null || echo "$BRANCH")"
rm -rf "$TMP_DIR"

# Query EC2 IMDSv2 securely (token required)
IMDS_BASE="http://169.254.169.254/latest"
TOKEN="$(curl -sf -X PUT "$IMDS_BASE/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600" || true)"
meta() {
  if [ -n "$TOKEN" ]; then
    curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" "$IMDS_BASE/meta-data/$1" || echo ""
  else
    echo ""
  fi
}

INSTANCE_ID="$(meta instance-id)"
AZ="$(meta placement/availability-zone)"
REGION="$(meta placement/region)"
PRIVATE_IP="$(meta local-ipv4)"
SECURITY_GROUPS="$(meta security-groups | tr '\n' ',' | sed 's/,$//')"
MAC="$(meta mac)"
VPC_ID=""
if [ -n "$MAC" ]; then
  VPC_ID="$(meta "network/interfaces/macs/$MAC/vpc-id")"
fi

cat > "$WEB_ROOT/server-info.json" <<EOF
{
  "environment": "AWS EC2",
  "region": "$REGION",
  "availabilityZone": "$AZ",
  "instanceId": "$INSTANCE_ID",
  "privateIp": "$PRIVATE_IP",
  "vpcId": "$VPC_ID",
  "securityGroups": "$SECURITY_GROUPS",
  "gateway": "$GATEWAY_INFO",
  "alb": "$ALB_DNS",
  "s3MediaBucket": "$S3_MEDIA_BUCKET",
  "s3ReportsBucket": "$S3_REPORTS_BUCKET",
  "dockerImage": "",
  "appVersion": "$APP_VERSION",
  "lambdas": {
    "thumbnail": "$THUMBNAIL_LAMBDA"
  },
  "audits": {
    "ec2Inventory": "$AUDIT_EC2_INVENTORY",
    "unattachedEbs": "$AUDIT_UNATTACHED_EBS",
    "securityGroupAudit": "$AUDIT_SG"
  }
}
EOF

chown -R www-data:www-data "$WEB_ROOT"
find "$WEB_ROOT" -type d -exec chmod 755 {} \;
find "$WEB_ROOT" -type f -exec chmod 644 {} \;

systemctl enable --now apache2
