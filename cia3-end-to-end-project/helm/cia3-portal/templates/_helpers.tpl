{{/*
Expand the name of the chart.
*/}}
{{- define "cia3-portal.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
If release name contains chart name it will be used as a full name.
*/}}
{{- define "cia3-portal.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Create chart name and version as used by the chart label.
*/}}
{{- define "cia3-portal.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Selector labels (immutable across upgrades).
*/}}
{{- define "cia3-portal.selectorLabels" -}}
app.kubernetes.io/name: {{ include "cia3-portal.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app: {{ include "cia3-portal.name" . }}
{{- end }}

{{/*
Common labels.
*/}}
{{- define "cia3-portal.labels" -}}
helm.sh/chart: {{ include "cia3-portal.chart" . }}
{{ include "cia3-portal.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Service name (defaults to cia3-portal-svc when release is cia3-portal).
*/}}
{{- define "cia3-portal.serviceName" -}}
{{- if .Values.service.nameOverride }}
{{- .Values.service.nameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-svc" (include "cia3-portal.fullname" .) | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/*
ConfigMap name.
*/}}
{{- define "cia3-portal.configMapName" -}}
{{- printf "%s-config" (include "cia3-portal.fullname" .) | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
ServiceAccount name.
*/}}
{{- define "cia3-portal.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (printf "%s-sa" (include "cia3-portal.fullname" .)) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/*
CronJob name (52-char Kubernetes limit; defaults to cia3-health-audit when release is cia3-portal).
*/}}
{{- define "cia3-portal.cronJobName" -}}
{{- if .Values.cronjob.nameOverride }}
{{- .Values.cronjob.nameOverride | trunc 52 | trimSuffix "-" }}
{{- else if eq .Release.Name "cia3-portal" }}
{{- "cia3-health-audit" }}
{{- else }}
{{- printf "%s-health-audit" (include "cia3-portal.fullname" .) | trunc 52 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/*
Cluster-local base URL for internal Jobs and CronJobs.
*/}}
{{- define "cia3-portal.clusterUrl" -}}
{{- $svc := include "cia3-portal.serviceName" . -}}
{{- $port := int .Values.service.port -}}
{{- if eq $port 80 -}}
http://{{ $svc }}.{{ .Release.Namespace }}.svc.cluster.local
{{- else -}}
http://{{ $svc }}.{{ .Release.Namespace }}.svc.cluster.local:{{ $port }}
{{- end -}}
{{- end }}
