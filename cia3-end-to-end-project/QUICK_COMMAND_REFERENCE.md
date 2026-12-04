# Quick Command Reference — CIA-3 End-to-End DevOps

Run commands from `cia3-end-to-end-project\` (Windows PowerShell 5.1):

## 1. Local Application, Tests & Chart Checks
```powershell
npm --prefix app ci
npm --prefix app run lint
npm --prefix app audit --omit=dev --audit-level=high
npm --prefix app run build
npm --prefix app test
helm lint .\helm\cia3-portal --strict
kubectl apply --dry-run=client -k .\monitoring
```

## 2. Full Cluster Deploy & Verification
```powershell
.\scripts\deploy_k8s_and_monitoring.ps1
.\scripts\verify_end_to_end.ps1
.\scripts\outage_and_recovery_test.ps1
```

## 3. Kubernetes Inspection Commands
```powershell
kubectl get nodes -o wide
kubectl get namespaces
kubectl get all,configmap,secret,cronjob,job -n cia3-devops
kubectl get pods -o wide -n cia3-devops
kubectl get endpoints -n cia3-devops
kubectl describe secret cia3-app-secrets -n cia3-devops
kubectl logs job/cia3-portal-smoke-job -n cia3-devops
```

## 4. Helm Lifecycle (Scaling, Rolling Update & Rollback)
```powershell
helm list -n cia3-devops
helm history cia3-portal -n cia3-devops
kubectl scale deployment/cia3-portal -n cia3-devops --replicas=3
kubectl scale deployment/cia3-portal -n cia3-devops --replicas=2
helm upgrade cia3-portal .\helm\cia3-portal -n cia3-devops -f .\helm\cia3-portal\values-v1.1.yaml --wait
helm rollback cia3-portal 1 -n cia3-devops --wait
```

## 5. Persistent Browser Access (Run in a Separate Terminal on Windows Docker Desktop)
```powershell
# Opens all 5 browser UI links together and keeps them active:
.\scripts\start_tunnels.ps1
# Portal:       http://127.0.0.1:8180
# Prometheus:   http://127.0.0.1:9190
# Alertmanager: http://127.0.0.1:9193
# Webhook:      http://127.0.0.1:9199
# Grafana:      http://127.0.0.1:3130/d/cia3-app-obs?refresh=5s
```

## 6. Clean Teardown
```powershell
helm uninstall cia3-portal -n cia3-devops
kubectl delete -k .\monitoring
kubectl delete namespace cia3-devops
```

