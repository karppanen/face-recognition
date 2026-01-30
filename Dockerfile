# Gunakan image Alpine yang ringan
FROM alpine:latest

# Install Git di Alpine
RUN apk add --no-cache git

# Set working directory di dalam container
WORKDIR /app

# Menjalankan container dengan shell interaktif
CMD ["sh"]
