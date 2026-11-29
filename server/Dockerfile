FROM node:22-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 ca-certificates curl ffmpeg \
  && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json server.mjs ./

ENV PORT=8787
EXPOSE 8787

CMD ["node", "server.mjs"]
