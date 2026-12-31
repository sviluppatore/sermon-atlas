FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --chmod=0444 server.mjs SermonAtlas.html manifest.webmanifest icon192.png icon512.png sw.js ./
USER node
EXPOSE 8080
CMD ["node","server.mjs"]
