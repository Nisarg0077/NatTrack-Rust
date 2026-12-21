use std::time::Instant;
use crate::models::RealtimeSpeed;

/// Exponential Moving Average (EMA) rate smoother for jitter-free real-time speed dials
#[derive(Debug, Clone)]
pub struct RateEstimator {
    alpha: f64,
    last_time: Option<Instant>,
    last_rx_bytes: u64,
    last_tx_bytes: u64,
    pub current_rx_bps: f64,
    pub current_tx_bps: f64,
    pub peak_rx_bps: f64,
    pub peak_tx_bps: f64,
}

impl RateEstimator {
    pub fn new(alpha: f64) -> Self {
        Self {
            alpha: alpha.clamp(0.01, 1.0),
            last_time: None,
            last_rx_bytes: 0,
            last_tx_bytes: 0,
            current_rx_bps: 0.0,
            current_tx_bps: 0.0,
            peak_rx_bps: 0.0,
            peak_tx_bps: 0.0,
        }
    }

    /// Update rate with new total readings and compute smoothed bytes per second
    pub fn update(&mut self, total_rx: u64, total_tx: u64) -> RealtimeSpeed {
        let now = Instant::now();

        if let Some(prev_time) = self.last_time {
            let dt = (now - prev_time).as_secs_f64();
            if dt > 0.05 {
                // On long pauses (e.g. wake from sleep) or counter resets, reset baseline
                // instead of injecting a bogus spike into EMA or peak throughput.
                let counter_reset = total_rx < self.last_rx_bytes || total_tx < self.last_tx_bytes;
                if dt > 10.0 || counter_reset {
                    self.current_rx_bps = 0.0;
                    self.current_tx_bps = 0.0;
                    self.last_time = Some(now);
                    self.last_rx_bytes = total_rx;
                    self.last_tx_bytes = total_tx;
                } else {
                    let delta_rx = total_rx - self.last_rx_bytes;
                    let delta_tx = total_tx - self.last_tx_bytes;

                    let instant_rx_bps = delta_rx as f64 / dt;
                    let instant_tx_bps = delta_tx as f64 / dt;

                    // Time-normalized EMA factor: equals self.alpha when dt == 1.0s
                    let tau = -1.0 / (1.0 - self.alpha.min(0.999)).ln();
                    let alpha_eff = (1.0 - (-dt / tau).exp()).clamp(0.01, 1.0);

                    self.current_rx_bps =
                        (alpha_eff * instant_rx_bps) + ((1.0 - alpha_eff) * self.current_rx_bps);
                    self.current_tx_bps =
                        (alpha_eff * instant_tx_bps) + ((1.0 - alpha_eff) * self.current_tx_bps);

                    if self.current_rx_bps > self.peak_rx_bps {
                        self.peak_rx_bps = self.current_rx_bps;
                    }
                    if self.current_tx_bps > self.peak_tx_bps {
                        self.peak_tx_bps = self.current_tx_bps;
                    }

                    self.last_time = Some(now);
                    self.last_rx_bytes = total_rx;
                    self.last_tx_bytes = total_tx;
                }
            }
        } else {
            self.last_time = Some(now);
            self.last_rx_bytes = total_rx;
            self.last_tx_bytes = total_tx;
        }

        RealtimeSpeed {
            current_rx_bps: self.current_rx_bps,
            current_tx_bps: self.current_tx_bps,
            current_total_bps: self.current_rx_bps + self.current_tx_bps,
            peak_rx_bps: self.peak_rx_bps,
            peak_tx_bps: self.peak_tx_bps,
            timestamp_millis: chrono::Local::now().timestamp_millis(),
        }
    }
}
