import express from "express";
import client, { collectDefaultMetrics } from "./monitoring.js";

const PORT = process.env.PORT || 3001;

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Node.js Monitoring in K8s using Prometheus & Grafana!");
});

collectDefaultMetrics({ timeout: 5000 });

app.get("/metrics", async (req, res) => {
    res.set("Content-Type", client.register.contentType);
    res.end(await client.register.metrics());
});

app.listen(PORT, () => {
    console.log(`App listening on port ${PORT}`);
});