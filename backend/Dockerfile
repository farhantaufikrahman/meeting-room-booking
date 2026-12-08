FROM golang:1-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /bin/api .

FROM alpine:3
COPY --from=builder /bin/api /bin/api
USER nobody
EXPOSE 8080
CMD ["/bin/api"]