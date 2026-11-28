-- Add DIAN electronic invoice fields to payments table
-- These store the response data from SaaS Vertical / Factus integration
ALTER TABLE payments ADD COLUMN IF NOT EXISTS invoice_number VARCHAR;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS cufe VARCHAR;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS qr_url VARCHAR;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS pdf_url VARCHAR;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS dian_status VARCHAR;


-- ==============================================================================
-- Tec360 GPS Platform (Traccar + Suscripciones + SIMs)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS gps_device_models (
    id UUID PRIMARY KEY,
    brand VARCHAR(80) NOT NULL,
    model VARCHAR(100) NOT NULL,
    traccar_protocol VARCHAR(40) NOT NULL,
    port INTEGER NOT NULL,
    network_type VARCHAR(16) NOT NULL DEFAULT '4G',
    id_format_rule VARCHAR(32) NOT NULL DEFAULT 'full_15',
    default_device_password VARCHAR(32) NOT NULL DEFAULT '123456',
    supports_dns BOOLEAN NOT NULL DEFAULT TRUE,
    sms_setup_templates TEXT NOT NULL DEFAULT '[]',
    cmd_engine_stop_sms VARCHAR(120) NOT NULL DEFAULT 'RELAY,1#',
    cmd_engine_resume_sms VARCHAR(120) NOT NULL DEFAULT 'RELAY,0#',
    traccar_stop_type VARCHAR(40) NOT NULL DEFAULT 'engineStop',
    traccar_resume_type VARCHAR(40) NOT NULL DEFAULT 'engineResume',
    is_generic BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_sim_plans (
    id UUID PRIMARY KEY,
    operator VARCHAR(50) NOT NULL,
    package_name VARCHAR(120) NOT NULL,
    recharge_cost_cop DOUBLE PRECISION NOT NULL,
    validity_days INTEGER NOT NULL DEFAULT 30,
    apn VARCHAR(120) NOT NULL,
    apn_user VARCHAR(60) NOT NULL DEFAULT '',
    apn_pass VARCHAR(60) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_sim_cards (
    id UUID PRIMARY KEY,
    iccid VARCHAR(32) NOT NULL UNIQUE,
    phone_number VARCHAR(32) NOT NULL,
    sim_plan_id UUID NOT NULL REFERENCES gps_sim_plans(id),
    holder_name VARCHAR(160) NOT NULL,
    holder_document VARCHAR(40) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    last_recharged_at TIMESTAMP,
    next_recharge_due_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_sim_recharges (
    id UUID PRIMARY KEY,
    sim_card_id UUID NOT NULL REFERENCES gps_sim_cards(id),
    subscription_id UUID,
    amount_cop DOUBLE PRECISION NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'manual_admin',
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    completed_by_id UUID REFERENCES users(id),
    external_reference VARCHAR(120),
    notes VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gps_devices (
    id UUID PRIMARY KEY,
    imei_raw VARCHAR(32) NOT NULL UNIQUE,
    traccar_unique_id VARCHAR(32) NOT NULL UNIQUE,
    traccar_device_id INTEGER,
    device_password VARCHAR(32) NOT NULL DEFAULT '123456',
    plate VARCHAR(24) NOT NULL,
    alias VARCHAR(120) NOT NULL,
    vehicle_type VARCHAR(32) NOT NULL DEFAULT 'motorcycle',
    model_id UUID NOT NULL REFERENCES gps_device_models(id),
    sim_card_id UUID NOT NULL REFERENCES gps_sim_cards(id),
    owner_id UUID REFERENCES users(id),
    installer_id UUID NOT NULL REFERENCES users(id),
    organization_id UUID REFERENCES organizations(id),
    service_id UUID REFERENCES services(id),
    status VARCHAR(32) NOT NULL DEFAULT 'registered',
    last_lat DOUBLE PRECISION,
    last_lng DOUBLE PRECISION,
    last_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 0,
    last_course DOUBLE PRECISION NOT NULL DEFAULT 0,
    ignition BOOLEAN NOT NULL DEFAULT FALSE,
    engine_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    battery_level INTEGER,
    power_voltage DOUBLE PRECISION,
    gsm_signal INTEGER,
    power_cut_alert BOOLEAN NOT NULL DEFAULT FALSE,
    last_seen_at TIMESTAMP,
    installed_at TIMESTAMP,
    suspended_at TIMESTAMP,
    referral_bonus_paid BOOLEAN NOT NULL DEFAULT FALSE,
    emergency_share_token VARCHAR(64),
    emergency_share_expires_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_plans (
    id UUID PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    months INTEGER NOT NULL DEFAULT 1,
    tec360_margin_cop DOUBLE PRECISION NOT NULL,
    discount_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_subscriptions (
    id UUID PRIMARY KEY,
    device_id UUID NOT NULL REFERENCES gps_devices(id),
    plan_id UUID REFERENCES gps_plans(id),
    is_first_month BOOLEAN NOT NULL DEFAULT FALSE,
    sim_cost_cop DOUBLE PRECISION NOT NULL,
    tec360_margin_cop DOUBLE PRECISION NOT NULL,
    wompi_fee_estimate_cop DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_cop DOUBLE PRECISION NOT NULL,
    starts_at TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL,
    grace_ends_at TIMESTAMP NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    payment_reference VARCHAR(120),
    reminder_7d_sent BOOLEAN NOT NULL DEFAULT FALSE,
    reminder_3d_sent BOOLEAN NOT NULL DEFAULT FALSE,
    reminder_1d_sent BOOLEAN NOT NULL DEFAULT FALSE,
    sim_risk_alert_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_claim_invites (
    id UUID PRIMARY KEY,
    device_id UUID NOT NULL REFERENCES gps_devices(id),
    client_phone VARCHAR(32) NOT NULL,
    client_name VARCHAR(160) NOT NULL,
    client_document VARCHAR(40) NOT NULL,
    claim_code VARCHAR(16) NOT NULL UNIQUE,
    is_claimed BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    claimed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gps_command_logs (
    id UUID PRIMARY KEY,
    device_id UUID NOT NULL REFERENCES gps_devices(id),
    user_id UUID NOT NULL REFERENCES users(id),
    command_type VARCHAR(40) NOT NULL,
    channel VARCHAR(32) NOT NULL,
    payload_sent VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'sent',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
