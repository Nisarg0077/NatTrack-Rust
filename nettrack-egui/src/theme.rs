use eframe::egui::{self, Color32, Frame, Margin, Rounding, Stroke, Vec2};

#[allow(dead_code)]
pub struct GlassTheme {
    pub is_dark: bool,
    pub bg: Color32,
    pub glass_surface: Color32,
    pub glass_surface_elevated: Color32,
    pub glass_border: Color32,
    pub glass_specular: Color32,
    pub primary: Color32,
    pub secondary: Color32,
    pub success: Color32,
    pub cyan: Color32,
    pub text_primary: Color32,
    pub text_secondary: Color32,
    pub rounding: Rounding,
}

impl GlassTheme {
    pub fn dark() -> Self {
        Self {
            is_dark: true,
            bg: Color32::from_rgb(10, 11, 14),                      // #0A0B0E Deep Obsidian
            glass_surface: Color32::from_rgba_premultiplied(20, 22, 31, 200), // Acrylic glass
            glass_surface_elevated: Color32::from_rgba_premultiplied(27, 30, 41, 230),
            glass_border: Color32::from_rgba_premultiplied(255, 255, 255, 38), // Subtle hairline
            glass_specular: Color32::from_rgba_premultiplied(255, 255, 255, 80), // Top glint
            primary: Color32::from_rgb(0, 122, 255),               // Apple System Blue
            secondary: Color32::from_rgb(88, 86, 214),             // Apple System Indigo
            success: Color32::from_rgb(52, 199, 89),               // Apple System Green
            cyan: Color32::from_rgb(6, 182, 212),                  // Cyan
            text_primary: Color32::from_rgb(255, 255, 255),
            text_secondary: Color32::from_rgba_premultiplied(235, 235, 245, 160),
            rounding: Rounding::same(18.0),
        }
    }

    pub fn light() -> Self {
        Self {
            is_dark: false,
            bg: Color32::from_rgb(232, 238, 245),                   // #E8EEF5 Slate Porcelain
            glass_surface: Color32::from_rgba_premultiplied(255, 255, 255, 210),
            glass_surface_elevated: Color32::from_rgba_premultiplied(242, 245, 250, 235),
            glass_border: Color32::from_rgba_premultiplied(0, 0, 0, 25),
            glass_specular: Color32::from_rgba_premultiplied(255, 255, 255, 200),
            primary: Color32::from_rgb(0, 122, 255),
            secondary: Color32::from_rgb(88, 86, 214),
            success: Color32::from_rgb(52, 199, 89),
            cyan: Color32::from_rgb(6, 182, 212),
            text_primary: Color32::from_rgb(28, 28, 30),
            text_secondary: Color32::from_rgba_premultiplied(60, 60, 67, 160),
            rounding: Rounding::same(18.0),
        }
    }

    pub fn glass_card_frame(&self) -> Frame {
        Frame {
            inner_margin: Margin::same(18.0),
            outer_margin: Margin::same(0.0),
            rounding: self.rounding,
            fill: self.glass_surface,
            stroke: Stroke::new(1.0_f32, self.glass_border),
            shadow: egui::epaint::Shadow {
                offset: Vec2::new(0.0, 8.0),
                blur: 24.0,
                spread: 0.0,
                color: if self.is_dark {
                    Color32::from_rgba_premultiplied(0, 0, 0, 90)
                } else {
                    Color32::from_rgba_premultiplied(0, 0, 0, 25)
                },
            },
        }
    }

    pub fn capsule_frame(&self) -> Frame {
        Frame {
            inner_margin: Margin::symmetric(14.0, 8.0),
            outer_margin: Margin::same(0.0),
            rounding: Rounding::same(999.0),
            fill: self.glass_surface_elevated,
            stroke: Stroke::new(1.0_f32, self.glass_border),
            shadow: egui::epaint::Shadow {
                offset: Vec2::new(0.0, 4.0),
                blur: 16.0,
                spread: 0.0,
                color: Color32::from_rgba_premultiplied(0, 0, 0, 70),
            },
        }
    }

    pub fn apply_to_ctx(&self, ctx: &egui::Context) {
        let mut visuals = if self.is_dark {
            egui::Visuals::dark()
        } else {
            egui::Visuals::light()
        };

        visuals.panel_fill = self.bg;
        visuals.window_fill = self.glass_surface_elevated;
        visuals.window_stroke = Stroke::new(1.0_f32, self.glass_border);
        visuals.window_rounding = self.rounding;

        // Custom widgets styling
        visuals.widgets.noninteractive.rounding = Rounding::same(12.0);
        visuals.widgets.inactive.rounding = Rounding::same(12.0);
        visuals.widgets.hovered.rounding = Rounding::same(12.0);
        visuals.widgets.active.rounding = Rounding::same(12.0);

        visuals.widgets.inactive.weak_bg_fill = Color32::from_rgba_premultiplied(255, 255, 255, 12);
        visuals.widgets.hovered.weak_bg_fill = Color32::from_rgba_premultiplied(255, 255, 255, 28);
        visuals.widgets.active.weak_bg_fill = Color32::from_rgba_premultiplied(0, 122, 255, 180);

        ctx.set_visuals(visuals);
    }
}
