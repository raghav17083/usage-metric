CREATE TABLE IF NOT EXISTS deployments (
  id UUID PRIMARY KEY,
  model TEXT NOT NULL CHECK (model IN ('model-a', 'model-b')),
  status TEXT NOT NULL CHECK (status IN ('provisioning', 'ready', 'terminated')),
  api_key TEXT UNIQUE,
  endpoint_url TEXT,
  provisioning_due_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ready_at TIMESTAMPTZ,
  terminated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS usage_events (
  id UUID PRIMARY KEY,
  api_key TEXT NOT NULL,
  deployment_id UUID NOT NULL REFERENCES deployments(id),
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL CHECK (input_tokens >= 0),
  output_tokens INTEGER NOT NULL CHECK (output_tokens >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deployments_api_key ON deployments(api_key);
CREATE INDEX IF NOT EXISTS idx_deployments_scheduler
  ON deployments(status, provisioning_due_at)
  WHERE status = 'provisioning';
CREATE INDEX IF NOT EXISTS idx_usage_events_api_key_created_at
  ON usage_events(api_key, created_at);
CREATE INDEX IF NOT EXISTS idx_usage_events_deployment_id
  ON usage_events(deployment_id);
