# monitoring-tutorial

A small Node.js (Express) app monitored with **Prometheus** and **Grafana** on a local Kubernetes cluster. Everything runs on a Windows 11 laptop using Docker Desktop's built-in Kubernetes, and Prometheus and Grafana are installed with Helm.

## What's in this repo

| Path | Purpose |
| --- | --- |
| `index.js` | Express server entry point |
| `monitoring.js` | Metrics setup for the app |
| `dockerfile`, `.dockerignore` | Build the container image |
| `k8s/` | Kubernetes manifests (`deployment.yaml`, `service.yaml`) and Helm values |

## Prerequisites

- Docker Desktop with Kubernetes enabled (Settings → Kubernetes → single-node kubeadm)
- `kubectl` (bundled with Docker Desktop)
- Helm (`winget install Helm.Helm`, then open a new terminal)

Check the cluster is ready:

```bat
kubectl get nodes
```

## 1. Build the image

```bat
docker build -t rashdk2001/nodejs-monitoring-tutorial .
```

The app listens on port **3001**.

## 2. Deploy the app

```bat
kubectl apply -f k8s/deployment.yaml -f k8s/service.yaml
kubectl get pods
kubectl port-forward svc/node-app 8080:3001
```

Open http://localhost:8080.

## 3. Install Prometheus

Save this as `k8s/prometheus-values.yaml`:

```yaml
alertmanager:
  enabled: false

server:
  service:
    type: NodePort
    nodePort: 30090

# Avoids a node-exporter crash on Docker Desktop (WSL2)
prometheus-node-exporter:
  hostRootFsMount:
    enabled: false

# Scrape the app in the default namespace
extraScrapeConfigs: |
  - job_name: node-app
    metrics_path: /metrics
    static_configs:
      - targets:
          - node-app.default.svc.cluster.local:3001
```

Then install:

```bat
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install prometheus prometheus-community/prometheus --namespace monitoring --create-namespace -f k8s/prometheus-values.yaml
kubectl get pods -n monitoring
```

## 4. Install Grafana

```bat
helm repo add grafana-community https://grafana-community.github.io/helm-charts
helm repo update
helm install grafana grafana-community/grafana --namespace monitoring --set service.type=NodePort --set service.nodePort=30091 --set persistence.enabled=false
```

Get the admin password (username `admin`). This version works in `cmd`:

```bat
kubectl get secret --namespace monitoring grafana -o go-template="{{index .data \"admin-password\" | base64decode}}"
```

On Linux or macOS, use `kubectl get secret --namespace monitoring grafana -o jsonpath="{.data.admin-password}" | base64 --decode`.

## 5. Connect and verify

Open each in its own terminal:

```bat
kubectl port-forward svc/prometheus-server 9090:80 -n monitoring
kubectl port-forward svc/grafana 3000:80 -n monitoring
```

- **Prometheus:** http://localhost:9090 → Status → Targets. The `node-app` target should be **UP**.
- **Grafana:** http://localhost:3000 → Connections → Data sources → Add data source → Prometheus.
  Set the URL to `http://prometheus-server.monitoring.svc.cluster.local` and click **Save & test**.
- In Grafana **Explore**, run `up{job="node-app"}`. A value of `1` means the app is being scraped.

## Troubleshooting

- **`prometheus-server` shows `CrashLoopBackOff`:** check `kubectl logs -n monitoring deploy/prometheus-server -c prometheus-server --previous`. A YAML mistake in the scrape config is the usual cause, for example `targets:[...]` without a space after the colon.
- **node-exporter crashes:** make sure `hostRootFsMount.enabled: false` is set (see step 3).
- **Grafana says "invalid URL":** the data source URL must start with `http://`.
- **Name doesn't resolve from Grafana:** use the service's ClusterIP from `kubectl get svc -n monitoring` as a fallback. The IP changes if the service is recreated.

## Cleanup

```bat
helm uninstall grafana -n monitoring
helm uninstall prometheus -n monitoring
kubectl delete namespace monitoring
kubectl delete -f k8s/deployment.yaml -f k8s/service.yaml
docker image prune -a
```
