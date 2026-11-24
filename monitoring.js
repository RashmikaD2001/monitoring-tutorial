import client from "prom-client";

export const collectDefaultMetrics = client.collectDefaultMetrics;
export default client;