use std::time::Instant;
use eframe::egui::{Color32, Pos2, Rect, Stroke, Ui};

pub struct LiquidRippleEngine {
    start_time: Instant,
    ripples: Vec<RippleWave>,
}

struct RippleWave {
    origin: Pos2,
    birth: Instant,
    max_radius: f32,
}

impl LiquidRippleEngine {
    pub fn new() -> Self {
        Self {
            start_time: Instant::now(),
            ripples: Vec::new(),
        }
    }

    /// Add a ripple from pointer interaction
    pub fn add_interaction(&mut self, pos: Pos2) {
        // Keep at most 8 active waves to prevent overhead
        if self.ripples.len() > 7 {
            self.ripples.remove(0);
        }
        self.ripples.push(RippleWave {
            origin: pos,
            birth: Instant::now(),
            max_radius: 280.0,
        });
    }

    /// Paint ambient background aurora glows and propagating water ripples
    pub fn paint_background(&mut self, ui: &mut Ui, rect: Rect, is_dark: bool) {
        let painter = ui.painter();
        let time = self.start_time.elapsed().as_secs_f32();

        // 1. Ambient Aurora Mesh Glow Blobs (Smooth Apple iOS 26 radiance)
        if is_dark {
            let cx1 = rect.min.x + rect.width() * 0.25 + (time * 0.4).sin() * 40.0;
            let cy1 = rect.min.y + rect.height() * 0.2 + (time * 0.3).cos() * 30.0;
            painter.circle_filled(
                Pos2::new(cx1, cy1),
                160.0,
                Color32::from_rgba_premultiplied(29, 78, 216, 25), // Sapphire
            );

            let cx2 = rect.max.x - rect.width() * 0.2 - (time * 0.35).cos() * 50.0;
            let cy2 = rect.max.y - rect.height() * 0.3 + (time * 0.45).sin() * 35.0;
            painter.circle_filled(
                Pos2::new(cx2, cy2),
                180.0,
                Color32::from_rgba_premultiplied(99, 102, 241, 20), // Indigo
            );

            let cx3 = rect.center().x + (time * 0.25).sin() * 60.0;
            let cy3 = rect.center().y + (time * 0.35).cos() * 40.0;
            painter.circle_filled(
                Pos2::new(cx3, cy3),
                140.0,
                Color32::from_rgba_premultiplied(6, 182, 212, 18), // Cyan
            );
        }

        // 2. Propagating Hydrodynamic Water Ripples
        let now = Instant::now();
        self.ripples.retain(|r| now.duration_since(r.birth).as_secs_f32() < 1.6);

        for r in &self.ripples {
            let elapsed = now.duration_since(r.birth).as_secs_f32();
            let progress = elapsed / 1.6;
            let radius = progress * r.max_radius;
            let alpha = ((1.0 - progress) * 90.0) as u8;

            if alpha > 2 {
                painter.circle_stroke(
                    r.origin,
                    radius,
                    Stroke::new(1.8 * (1.0 - progress), Color32::from_rgba_premultiplied(56, 189, 248, alpha)),
                );
                // Secondary damped inner ripple
                if radius > 25.0 {
                    let inner_alpha = (alpha as f32 * 0.5) as u8;
                    painter.circle_stroke(
                        r.origin,
                        radius - 20.0,
                        Stroke::new(1.0_f32, Color32::from_rgba_premultiplied(125, 211, 252, inner_alpha)),
                    );
                }
            }
        }
    }
}
