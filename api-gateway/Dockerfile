# use the offical Node.js image as a parent image

FROM node:18-alpine

WORKDIR /usr/src/app 
COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000
CMD ["node","src/server.js"]