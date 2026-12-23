# Ephemeral PR preview: static site, unprivileged nginx, no secrets, no network calls.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY index.html app.js styles.css /usr/share/nginx/html/
EXPOSE 8080
