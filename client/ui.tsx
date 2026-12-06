import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { copyText, Icon, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View, type DimensionValue, type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import type { Money } from "../shared/monid";
import { isDark, monidColors, type MonidColors } from "./brand";

export type Theme = PluginScreenProps["theme"];

type Tone = "neutral" | "active" | "success" | "warning" | "danger";

// Paseo's design tokens (packages/app/src/styles/theme.ts, components/ui/control-geometry.ts).
// Plugins receive its colors but not its scales, so spacing, type, radii and control heights are mirrored here.
export const space = { 0.5: 2, 1: 4, 1.5: 6, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;
const font = { sm: 12, base: 14, title: 20 } as const;
const radius = { lg: 8, full: 9999 } as const;
// Pointer-driven (desktop, web) controls are 32/28 tall; touch controls keep the 44pt hit target.
const touch = Platform.OS !== "web";
const control = { md: touch ? 44 : 32, sm: touch ? 32 : 28, segment: touch ? 36 : 26 } as const;
const mono = Platform.OS === "ios" ? "Menlo" : Platform.OS === "web" ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "monospace";

// Tinted status badges: a translucent hue fill with a darker (light theme) or lighter (dark theme)
// label of the same hue, and a hairline edge from the label color. sRGB conversions of
// oklch(0.62 C h / a) fills and oklch(0.48–0.5 | 0.72–0.78 C h) labels.
type Badge = { bg: string; fg: string; edge: string };
const badgeHues = {
  active: { fill: "48, 130, 246", light: "11, 88, 187", dark: "105, 165, 254" },
  success: { fill: "14, 160, 83", light: "3, 113, 56", dark: "66, 192, 112" },
  warning: { fill: "185, 118, 0", light: "137, 87, 0", dark: "233, 170, 71" },
  danger: { fill: "226, 73, 71", light: "176, 42, 45", dark: "251, 129, 122" },
} as const;

function badgePalette(colors: Theme["colors"]): Record<Tone, Badge> {
  const dark = isDark(colors.surface0);
  const tint = ({ fill, light, dark: onDark }: (typeof badgeHues)[keyof typeof badgeHues], fillAlpha: number): Badge => {
    const fg = dark ? onDark : light;
    return { bg: `rgba(${fill}, ${dark ? 0.2 : fillAlpha})`, fg: `rgb(${fg})`, edge: `rgba(${fg}, ${dark ? 0.24 : 0.2})` };
  };
  return {
    neutral: { bg: colors.surface2, fg: colors.foregroundMuted, edge: colors.border },
    active: tint(badgeHues.active, 0.12),
    success: tint(badgeHues.success, 0.12),
    warning: tint(badgeHues.warning, 0.14),
    danger: tint(badgeHues.danger, 0.12),
  };
}

type Styles =
  & Record<"screen" | "content" | "card" | "list" | "row" | "searchRow" | "searchInput" |
    "button" | "buttonSm" | "secondary" | "ghost" | "primary" | "pressed" | "disabled" | "bar" | "control" |
    "controlFramed" | "selected" | "focus" | "pill" | "rule" | "metric" | "resultCard" | "cardPressed", ViewStyle>
  & Record<"title" | "heading" | "text" | "secondaryText" | "muted" | "input" | "editor" | "code" |
    "primaryLabel" | "buttonLabel" | "buttonLabelSm" | "ghostLabel" | "label" | "amount" | "price" | "error", TextStyle>
  & { tones: Record<Tone, string>; badges: Record<Tone, Badge>; brand: MonidColors; skeleton: string };

export function useMonidStyles({ colors }: Theme) {
  return useMemo(() => {
    // Paseo supplies surfaces, text and status colors; Monid's blue replaces Paseo's accent.
    const brand = monidColors(colors.surface0);
    return {
      ...StyleSheet.create<Omit<Styles, "tones" | "badges" | "brand" | "skeleton">>({
        screen: { flex: 1, backgroundColor: colors.surface0 },
        content: { width: "100%", maxWidth: 820, alignSelf: "center", gap: space[6] },
        card: {
          padding: space[4], gap: space[3], borderRadius: radius.lg, borderWidth: 1,
          backgroundColor: colors.surface1, borderColor: colors.border,
        },
        list: { gap: space[2] },
        row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2] },
        searchRow: { flexDirection: "row", alignItems: "center", gap: space[2] },
        // Hierarchy comes from weight and color, not size: names are medium, content is normal.
        title: { fontSize: font.title, lineHeight: 28, fontWeight: "500", color: colors.foreground },
        heading: { fontSize: font.base, lineHeight: 20, fontWeight: "500", color: colors.foreground },
        text: { fontSize: font.base, lineHeight: 20, color: colors.foreground },
        secondaryText: { fontSize: font.base, lineHeight: 20, color: colors.foregroundMuted },
        muted: { fontSize: font.sm, lineHeight: 18, color: colors.foregroundMuted },
        label: { fontSize: font.sm, lineHeight: 16, color: colors.foregroundMuted },
        error: { fontSize: font.sm, lineHeight: 18, color: colors.statusDanger },
        input: {
          minHeight: control.md, paddingHorizontal: space[3], paddingVertical: space[1.5], borderRadius: radius.lg,
          borderWidth: 1, borderColor: "transparent", backgroundColor: colors.surface2, color: colors.foreground,
          fontSize: font.base,
        },
        searchInput: { flex: 1, minWidth: 0 },
        editor: { minHeight: 116, maxHeight: 270, paddingVertical: space[2], fontSize: 13, textAlignVertical: "top", fontFamily: mono },
        code: {
          padding: space[3], borderRadius: radius.lg, backgroundColor: colors.surface2, color: colors.foreground,
          fontSize: font.sm, lineHeight: 18, fontFamily: mono,
        },
        // Paseo buttons are pills with medium labels; the default kind is a surface-filled secondary.
        button: {
          alignSelf: "flex-start", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[2],
          minHeight: control.md, paddingHorizontal: touch ? space[6] : space[4], borderRadius: radius.full, borderWidth: 1,
        },
        buttonSm: { minHeight: control.sm, paddingHorizontal: space[3], gap: space[1.5] },
        secondary: { backgroundColor: colors.surface2, borderColor: colors.surface2 },
        ghost: { backgroundColor: "transparent", borderColor: "transparent", paddingHorizontal: space[2] },
        // A slight raise: a darker edge and a soft contact shadow under the filled call to action.
        primary: {
          backgroundColor: brand.fill, borderColor: brand.edge,
          shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
        },
        primaryLabel: { color: brand.fillForeground },
        buttonLabel: { fontSize: font.base, fontWeight: "500", color: colors.foreground },
        buttonLabelSm: { fontSize: font.sm },
        ghostLabel: { color: colors.foregroundMuted },
        amount: { fontSize: font.title, lineHeight: 28, fontWeight: "500", color: colors.foreground, fontVariant: ["tabular-nums"] },
        // The money figure on a card: the number a user scans for, one step above body text.
        price: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: colors.foreground, fontVariant: ["tabular-nums"] },
        // Segmented control: recessed surface2 track, elevated thumb on the selected segment.
        bar: { alignSelf: "flex-start", flexDirection: "row", gap: space[0.5], padding: space[0.5], borderRadius: radius.full, backgroundColor: colors.surface2 },
        control: {
          alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: space[1.5], minHeight: control.segment,
          paddingHorizontal: space[3], borderRadius: radius.full, borderWidth: 1, borderColor: "transparent",
        },
        controlFramed: { minHeight: control.sm, backgroundColor: colors.surface2, borderColor: colors.surface2 },
        selected: {
          backgroundColor: colors.surface0, borderColor: colors.border,
          shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 },
        },
        focus: { borderColor: brand.accent },
        pill: {
          alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: space[1.5], paddingHorizontal: space[2],
          paddingVertical: 2, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2,
        },
        rule: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space[3] },
        metric: { gap: space[0.5], minWidth: 0 },
        resultCard: { gap: space[2], padding: space[3], borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface0 },
        cardPressed: { backgroundColor: colors.surface2 },
        pressed: { opacity: 0.85 },
        disabled: { opacity: 0.5 },
      }),
      tones: {
        neutral: colors.foregroundMuted, active: brand.accent, success: colors.statusSuccess,
        warning: colors.statusWarning, danger: colors.statusDanger,
      },
      badges: badgePalette(colors),
      skeleton: colors.border,
      brand,
    } satisfies Styles;
  }, [colors]);
}

export function ScreenBody({ styles, compact, children }: { styles: Styles; compact: boolean; children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={[styles.content, { paddingHorizontal: compact ? space[4] : space[6], paddingTop: space[4], paddingBottom: space[8] }]}>
        {children}
      </View>
    </ScrollView>
  );
}

export function Button({ styles, label, onPress, disabled, primary, ghost, small, icon, accessibilityLabel }: {
  styles: Styles;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** The one filled call to action on a surface. */
  primary?: boolean;
  /** Chrome such as Back: no fill, muted label. */
  ghost?: boolean;
  /** Dense inline actions inside cards and rows. */
  small?: boolean;
  /** Lucide icon name shown before the label. */
  icon?: string;
  accessibilityLabel?: string;
}) {
  const iconColor = primary ? styles.brand.fillForeground : styles.tones.neutral;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, small && styles.buttonSm, primary ? styles.primary : ghost ? styles.ghost : styles.secondary,
        pressed && styles.pressed, disabled && styles.disabled,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 14 : 16} color={iconColor} />}
      <Text style={[styles.buttonLabel, small && styles.buttonLabelSm, primary && styles.primaryLabel, ghost && styles.ghostLabel]}>{label}</Text>
    </Pressable>
  );
}

export function StatusPill({ styles, label, tone = "neutral" }: { styles: Styles; label: string; tone?: Tone }) {
  const { bg, fg, edge } = styles.badges[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg, borderColor: edge }]}>
      <Text style={[styles.label, { color: fg, fontWeight: "500" }]}>{label}</Text>
    </View>
  );
}

/** A neutral fact chip (price type, offer) that sits beside status badges. */
export function Chip({ styles, label, tone = "neutral" }: { styles: Styles; label: string; tone?: Tone }) {
  const { bg, fg, edge } = styles.badges[tone];
  return <View style={[styles.pill, { backgroundColor: bg, borderColor: edge }]}><Text style={[styles.label, { color: fg }]}>{label}</Text></View>;
}

const noticeIcons: Record<Tone, string> = { neutral: "Info", active: "Info", success: "CircleCheck", warning: "TriangleAlert", danger: "CircleAlert" };

/**
 * A page-level notice in Paseo's Alert shape: a 1px tinted border on a transparent body, a small
 * tinted icon, the title in the tone color, the description muted, and quiet actions below.
 */
export function Notice({ styles, tone = "neutral", title, children, actions }: {
  styles: Styles; tone?: Tone; title: string; children?: ReactNode; actions?: ReactNode;
}) {
  const { fg, edge } = styles.badges[tone];
  const color = tone === "neutral" ? styles.tones.neutral : fg;
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", gap: space[2], padding: space[3], borderRadius: radius.lg, borderWidth: 1, borderColor: tone === "neutral" ? styles.skeleton : edge }}>
      <View style={{ marginTop: 2 }}><Icon name={noticeIcons[tone]} size={16} color={color} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
        <Text style={[styles.heading, { color: tone === "neutral" ? styles.heading.color : fg }]}>{title}</Text>
        {children && <Text style={styles.muted}>{children}</Text>}
        {actions && <View style={[styles.row, { marginTop: space[1] }]}>{actions}</View>}
      </View>
    </View>
  );
}

export function InlineControl({ styles, label, icon, leading, onPress, selected, expanded, accessibilityLabel, tab = false }: {
  styles: Styles; label: string; icon?: string; leading?: ReactNode; onPress: () => void; selected?: boolean; expanded?: boolean;
  accessibilityLabel?: string; tab?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  // Ring only for keyboard focus (like :focus-visible). The browser focuses a control on mouse
  // down, before Pressable's press-in, so a pointer over the control is what marks a mouse focus.
  // The selected thumb already marks a clicked control.
  const pointer = useRef(false);
  return (
    <Pressable accessibilityRole={tab ? "tab" : "button"} accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected, expanded }}
      onPress={onPress} onHoverIn={() => { pointer.current = true; }} onHoverOut={() => { pointer.current = false; }}
      onPressIn={() => setFocused(false)} onFocus={() => setFocused(!pointer.current)} onBlur={() => setFocused(false)}
      style={({ pressed }) => [styles.control, !tab && styles.controlFramed, selected && styles.selected, focused && styles.focus, pressed && styles.pressed]}>
      {leading ?? (icon && <Icon name={icon} size={14} color={selected && tab ? styles.tones.active : styles.tones.neutral} />)}
      <Text style={[styles.buttonLabel, styles.buttonLabelSm, !selected && styles.ghostLabel]}>{label}</Text>
    </Pressable>
  );
}

export function PrivacyControl({ styles, hidden, onToggle }: { styles: Styles; hidden: boolean; onToggle: () => void }) {
  return <InlineControl styles={styles} label={hidden ? "Show IDs" : "Hide IDs"}
    accessibilityLabel={hidden ? "Show workspace and run IDs" : "Hide workspace and run IDs"}
    icon={hidden ? "EyeOff" : "Eye"} onPress={onToggle} selected={hidden} />;
}

export function formatMoney({ value, currency }: Money) {
  return `${value} ${currency}`;
}

/** The headline cost: "Free" when Monid estimates nothing, otherwise the amount and currency. */
export function estimateLabel(money: Money) {
  return money.value === 0 ? "Free" : formatMoney(money);
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function ErrorText({ styles, children }: { styles: Styles; children: string }) {
  return <Text accessibilityRole="alert" accessibilityLiveRegion="polite" selectable style={styles.error}>{children}</Text>;
}

const PREVIEW_CHARS = 4_000;
const PREVIEW_LINES = 30;

export function JsonBlock({ styles, label, value, preview = false }: {
  styles: Styles;
  label: string;
  value: unknown;
  preview?: boolean;
}) {
  const toast = useToast();
  const { json, visible } = useMemo(() => {
    const json = JSON.stringify(value, null, 2);
    if (!preview) return { json, visible: json };
    const visible = json.slice(0, PREVIEW_CHARS).split("\n", PREVIEW_LINES).join("\n");
    return { json, visible };
  }, [value, preview]);
  const truncated = visible.length < json.length;

  async function copy() {
    try {
      await copyText(json);
      toast.show(`Copied ${label.toLowerCase()}`, { variant: "success" });
    } catch {
      toast.error("Could not copy JSON to the clipboard.");
    }
  }

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.label}>{label}</Text>
      <Text selectable style={styles.code}>{visible}{truncated ? "\n…" : ""}</Text>
      {truncated && (
        <View style={styles.row}>
          <Text style={styles.muted}>Preview truncated</Text>
          <Button styles={styles} small label={`Copy full ${label.toLowerCase()}`} onPress={copy} />
        </View>
      )}
    </View>
  );
}

// Skeletons follow Paseo's (components/ui/skeleton.tsx): flat shapes in the size of the content they
// stand in for, pulsing together between 40% and 80% opacity over two seconds. They use `border`,
// the plugin palette's closest match to the selected-row fill Paseo paints its own skeletons with.

/** One looping value per skeleton, shared by its shapes so they pulse together. Still when the user reduces motion. */
export function useSkeletonPulse() {
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled || reduce) return;
      pulse.setValue(0);
      animation = Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1000, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 0, duration: 1000, useNativeDriver: Platform.OS !== "web" }),
      ]));
      animation.start();
    });
    return () => { cancelled = true; animation?.stop(); };
  }, [pulse]);
  return pulse;
}

/** A placeholder shape. Text bones default to a 12px bar centred in a 20px line, so swapping in text does not move anything. */
export function Bone({ styles, pulse, width = "100%", height = 12, line = 20, radius = 4, style }: {
  styles: Styles; pulse: Animated.Value; width?: DimensionValue; height?: number; line?: number; radius?: number; style?: StyleProp<ViewStyle>;
}) {
  const opacity = useMemo(() => pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] }), [pulse]);
  return (
    <View style={[{ height: Math.max(line, height), justifyContent: "center", width }, style]}>
      <Animated.View style={{ height, borderRadius: radius, backgroundColor: styles.skeleton, opacity }} />
    </View>
  );
}

/** Screen-reader text for a skeleton group, which itself is decoration. */
export function SkeletonGroup({ label, style, children }: { label: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={style}>{children}</View>;
}
