# Apache Kafka Setup & Connection Guide

## 1. Local Kafka with Docker Compose
If Docker Desktop is installed, start single-node Apache Kafka (KRaft mode) and Kafka UI:

```powershell
docker compose up -d kafka kafka-ui
```

- Kafka Bootstrap Server: `localhost:9092`
- Kafka UI: `http://localhost:8080`
- Auto-topic creation is enabled (`KAFKA_AUTO_CREATE_TOPICS_ENABLE=true`).

To create topics explicitly with partitions:
```powershell
docker exec -it pulsefleet-kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --create --if-not-exists --topic pulsefleet.telemetry.raw --partitions 3 --replication-factor 1
docker exec -it pulsefleet-kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --create --if-not-exists --topic pulsefleet.telemetry.processed --partitions 3 --replication-factor 1
docker exec -it pulsefleet-kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --create --if-not-exists --topic pulsefleet.alerts.events --partitions 3 --replication-factor 1
```

## 2. Connecting to External / Managed / Condense Kafka Clusters
Set the following in `.env` (never hardcode credentials in source files):

```env
TELEMETRY_MODE=kafka-condense
SIMULATOR_MODE=kafka

KAFKA_BROKERS=broker1.example.com:9092,broker2.example.com:9092
KAFKA_INPUT_TOPIC=pulsefleet.telemetry.raw
KAFKA_OUTPUT_TOPIC=pulsefleet.telemetry.processed
KAFKA_GROUP_ID=pulsefleet-backend-consumer

KAFKA_SECURITY_PROTOCOL=SASL_SSL
KAFKA_SASL_MECHANISM=SCRAM-SHA-256
KAFKA_SASL_USERNAME=<your-username>
KAFKA_SASL_PASSWORD=<your-password>
KAFKA_SSL_REJECT_UNAUTHORIZED=true
```

If using a private CA certificate, set `KAFKA_SSL_CA_PATH=C:\path\to\ca.pem`.

## 3. Verifying Connectivity
Start the backend and query `/api/system/health` (or view the **System Monitoring** page):
- `kafka.connected: true` confirms KafkaJS broker handshake and consumer group heartbeat.
- `condense.status: "receiving_from_output_topic"` appears once processed events arrive on `KAFKA_OUTPUT_TOPIC`.
