#!/bin/sh
cat > /usr/share/nginx/html/config.js << EOF
window.CONFIG = {
  APP_NAME: "${APP_NAME:-TodaHub}",
  ZONE: "${ZONE:-Mamburao}",
  COMMISSION: ${COMMISSION:-1}
};
EOF
echo "config.js generated: APP_NAME=${APP_NAME:-TodaHub} ZONE=${ZONE:-Mamburao}"