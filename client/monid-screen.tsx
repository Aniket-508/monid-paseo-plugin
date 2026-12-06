import { useRpc, type PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type ComponentProps, type ReactNode } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { discoverRpc, inspectRpc, quoteRpc, type EndpointDetails, type EndpointRef, type EndpointSummary } from "../shared/monid";
import { buildFormToolInput, parseRawToolInput, toolInputModel } from "../shared/tool-input";
import { monidMark } from "./brand";
import { FlowScreen } from "./flow-board";
import { QuoteCard } from "./quote-card";
import { ToolInputForm, type ToolInputDraft } from "./tool-input-form";
import {
  Bone, Button, Chip, errorMessage, ErrorText, estimateLabel, formatMoney, InlineControl, JsonBlock, Notice, ScreenBody, SkeletonGroup, space, StatusPill,
  type Theme, useMonidStyles, useSkeletonPulse,
} from "./ui";

type Styles = ComponentProps<typeof Button>["styles"];

const GRID_GAP = space[3];
const CARD_MIN_WIDTH = 240;
const catalogStyles = StyleSheet.create({
  navigation: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: space[2] },
  brand: { flexDirection: "row", alignItems: "center", gap: space[2] },
  intro: { gap: space[1] },
  search: { gap: space[3] },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  resultsHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space[2] },
  resultsTitle: { flex: 1, minWidth: 0 },
  endpointCopy: { flexGrow: 1, gap: space[2] },
  // Cards in a row share one grid: the description always takes three lines and the facts row one
  // pill's height, so names, badges and prices sit at the same height in every card.
  description: { minHeight: 60 },
  facts: { minHeight: 22 },
  endpointHeading: { gap: space[0.5] },
  inspector: { gap: space[6] },
  field: { gap: space[1.5] },
  endpointFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] },
  price: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  back: { marginLeft: -space[2], marginBottom: -space[3] },
});

const starters = ["Web search", "Extract a web page", "Research a company"];
const healthLabels = { healthy: "Healthy", stable: "Stable", degraded: "Degraded", outage: "Outage" };
const healthTones = { healthy: "success", stable: "active", degraded: "warning", outage: "danger" } as const;

export function MonidScreen({ theme, host, layout }: PluginScreenProps) {
  return <MonidHome key={host.id} theme={theme} hostId={host.id} compact={layout.compact} />;
}

function MonidHome({ theme, hostId, compact }: { theme: Theme; hostId: string; compact: boolean }) {
  const styles = useMonidStyles(theme);
  const [tab, setTab] = useState<"catalog" | "flow">("catalog");
  return (
    <View style={styles.screen}>
      <View style={[styles.content, catalogStyles.navigation, { paddingHorizontal: compact ? space[4] : space[6], paddingTop: space[4] }]}>
        <View style={catalogStyles.brand}>
          <Icon icon={monidMark} size={20} />
          <Text style={styles.heading}>Monid</Text>
        </View>
        <View accessibilityRole="tablist" style={styles.bar}>
          <InlineControl styles={styles} tab icon="Search" label="Find a tool" selected={tab === "catalog"} onPress={() => setTab("catalog")} />
          <InlineControl styles={styles} tab icon="Workflow" label="Flow" selected={tab === "flow"} onPress={() => setTab("flow")} />
        </View>
      </View>
      {tab === "catalog" ? <Catalog theme={theme} compact={compact} /> : <FlowScreen theme={theme} hostId={hostId} compact={compact} />}
    </View>
  );
}

function Catalog({ theme, compact }: { theme: Theme; compact: boolean }) {
  const styles = useMonidStyles(theme);
  const discover = useRpc(discoverRpc);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EndpointRef | null>(null);
  const search = useMutation({ mutationFn: discover, retry: false, networkMode: "always" });

  function submitSearch(value: string) {
    const trimmed = value.trim();
    if (trimmed && !search.isPending) search.mutate({ query: trimmed });
  }

  if (selected) {
    return <EndpointInspector theme={theme} compact={compact} endpoint={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <ScreenBody styles={styles} compact={compact}>
      <View style={catalogStyles.search}>
        <View style={catalogStyles.intro}>
          <Text accessibilityRole="header" style={styles.title}>Find a tool</Text>
          <Text style={styles.secondaryText}>Search by task or provider. Inspect an endpoint and get a free quote before you decide to run it.</Text>
        </View>
        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Search Monid endpoints"
            placeholder="What do you want to do?"
            placeholderTextColor={theme.colors.foregroundMuted}
            style={[styles.input, styles.searchInput]}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => submitSearch(query)}
            maxLength={200}
            returnKeyType="search"
          />
          <Button styles={styles} primary label={search.isPending ? "Searching..." : "Search"} disabled={!query.trim() || search.isPending}
            onPress={() => submitSearch(query)} />
        </View>
        {!search.data && (
          <View style={styles.row}>
            <Text style={styles.label}>Try</Text>
            {starters.map((starter) => (
              <Button key={starter} styles={styles} small label={starter} disabled={search.isPending} onPress={() => {
                setQuery(starter);
                submitSearch(starter);
              }} />
            ))}
          </View>
        )}
        {search.isError && <ErrorText styles={styles}>{`Search failed: ${errorMessage(search.error)}`}</ErrorText>}
      </View>
      {search.isPending && <ResultsSkeleton compact={compact} styles={styles} />}
      {search.data && (
        <View style={catalogStyles.search}>
          <View style={catalogStyles.resultsHeader}>
            <Text accessibilityRole="header" style={[styles.heading, catalogStyles.resultsTitle]}>Results for “{search.variables?.query}”</Text>
            <Text accessibilityLiveRegion="polite" style={styles.muted}>{search.data.length} {search.data.length === 1 ? "endpoint" : "endpoints"}</Text>
          </View>
          {search.data.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.heading}>No matching endpoints</Text>
              <Text style={styles.muted}>Try a different task or search by provider name.</Text>
            </View>
          ) : (
            <ResultGrid results={search.data} compact={compact} theme={theme} styles={styles} onSelect={setSelected} />
          )}
        </View>
      )}
    </ScreenBody>
  );
}

/** Lays cards out in as many columns of at least CARD_MIN_WIDTH as fit; one column when compact. */
function useGrid(compact: boolean) {
  const [width, setWidth] = useState(0);
  const columns = compact ? 1 : Math.max(1, Math.floor((width + GRID_GAP) / (CARD_MIN_WIDTH + GRID_GAP)));
  const cardWidth = columns === 1 ? "100%" as const : Math.floor((width - (columns - 1) * GRID_GAP) / columns);
  return { columns, cardWidth, onLayout: (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width) };
}

/** Six result cards drawn as the real card's rows, so results replace it without a shift. */
function ResultsSkeleton({ compact, styles }: { compact: boolean; styles: Styles }) {
  const pulse = useSkeletonPulse();
  const { cardWidth, onLayout } = useGrid(compact);
  return (
    <SkeletonGroup label="Searching Monid" style={catalogStyles.search}>
      <View style={catalogStyles.resultsHeader}>
        <Bone styles={styles} pulse={pulse} width="40%" />
        <Bone styles={styles} pulse={pulse} width={72} height={10} line={18} />
      </View>
      <View style={catalogStyles.grid} onLayout={onLayout}>
        {[0, 1, 2, 3, 4, 5].map((key) => (
          <View key={key} style={[styles.card, { width: cardWidth }]}>
            <View style={catalogStyles.endpointCopy}>
              <View style={catalogStyles.endpointHeading}>
                <Bone styles={styles} pulse={pulse} width="45%" />
                <Bone styles={styles} pulse={pulse} width="35%" height={10} line={18} />
              </View>
              <View style={catalogStyles.description}>
                <Bone styles={styles} pulse={pulse} />
                <Bone styles={styles} pulse={pulse} width="92%" />
                <Bone styles={styles} pulse={pulse} width="60%" />
              </View>
              <View style={[styles.row, catalogStyles.facts]}>
                <Bone styles={styles} pulse={pulse} width={64} height={20} line={22} radius={999} />
                <Bone styles={styles} pulse={pulse} width={88} height={10} line={18} />
              </View>
            </View>
            <View style={[styles.rule, catalogStyles.endpointFooter]}>
              <View style={catalogStyles.price}>
                <Bone styles={styles} pulse={pulse} width="45%" height={14} line={22} />
                <Bone styles={styles} pulse={pulse} width="25%" height={10} line={18} />
              </View>
              <Bone styles={styles} pulse={pulse} width={72} height={28} line={28} radius={999} />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

function ResultGrid({ results, compact, theme, styles, onSelect }: {
  results: EndpointSummary[];
  compact: boolean;
  theme: Theme;
  styles: Styles;
  onSelect: (endpoint: EndpointRef) => void;
}) {
  const { cardWidth, onLayout } = useGrid(compact);

  return (
    <View style={catalogStyles.grid} onLayout={onLayout}>
      {results.map((endpoint) => {
        const name = endpoint.providerName || endpoint.provider;
        return (
          <View key={`${endpoint.provider}:${endpoint.endpoint}`} style={[styles.card, { width: cardWidth }]}>
            <View style={catalogStyles.endpointCopy}>
              <View style={catalogStyles.endpointHeading}>
                <Text accessibilityRole="header" numberOfLines={1} style={styles.heading}>{name}</Text>
                <Text selectable numberOfLines={1} style={styles.muted}>{endpoint.endpoint}</Text>
              </View>
              <Text numberOfLines={3} style={[styles.secondaryText, catalogStyles.description]}>{endpoint.description ?? ""}</Text>
              <EndpointFacts endpoint={endpoint} styles={styles} reserve />
            </View>
            <View style={[styles.rule, catalogStyles.endpointFooter]}>
              <EndpointCost endpoint={endpoint} styles={styles} />
              <Button
                styles={styles}
                small
                label="Inspect"
                accessibilityLabel={`Inspect ${name} ${endpoint.endpoint}`}
                onPress={() => onSelect({ provider: endpoint.provider, endpoint: endpoint.endpoint })}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function endpointPrice({ estimate, priceType }: EndpointSummary) {
  if (estimate) return `${formatMoney(estimate)} per call`;
  return priceType === "PER_CALL"
    ? "No fixed per-call price reported"
    : `No quote: ${priceType.toLowerCase().replaceAll("_", "-") || "this"} pricing isn't fixed per call`;
}

/**
 * The cost is what a user scans a card for. It is always two single lines (figure, then unit or
 * reason) so every card's footer is the same height and the dividers line up across a row.
 */
function EndpointCost({ endpoint, styles }: { endpoint: EndpointSummary; styles: Styles }) {
  const { estimate, priceType } = endpoint;
  const reason = priceType === "PER_CALL" ? "No fixed per-call price"
    : priceType ? `${priceType.charAt(0)}${priceType.slice(1).toLowerCase().replaceAll("_", "-")} pricing` : "Price not fixed per call";
  return (
    <View style={catalogStyles.price} accessible accessibilityLabel={endpointPrice(endpoint)}>
      <Text numberOfLines={1} style={[styles.price, !estimate && { color: styles.tones.neutral, fontWeight: "400" },
        estimate?.value === 0 && { color: styles.badges.success.fg }]}>
        {estimate ? estimateLabel(estimate) : "No quote"}
      </Text>
      <Text numberOfLines={1} style={styles.muted}>{estimate ? "per call" : reason}</Text>
    </View>
  );
}

function runtimeLabel(ms: number) {
  if (ms < 1_000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${Number((ms / 1_000).toFixed(1))} s`;
  return `${Number((ms / 60_000).toFixed(1))} min`;
}

function EndpointFacts({ endpoint: { health, typicalRunMs, offerLabel }, styles, reserve = false }: {
  endpoint: EndpointSummary; styles: Styles; reserve?: boolean;
}) {
  if (!reserve && !health && typicalRunMs === undefined && !offerLabel) return null;
  return (
    <View style={[styles.row, reserve && catalogStyles.facts]}>
      {health && <StatusPill styles={styles} label={healthLabels[health]} tone={healthTones[health]} />}
      {offerLabel && <Chip styles={styles} label={offerLabel} tone="active" />}
      {typicalRunMs !== undefined && <Text style={styles.muted}>Typical run {runtimeLabel(typicalRunMs)}</Text>}
    </View>
  );
}

function BackButton({ styles, disabled, onPress }: { styles: Styles; disabled?: boolean; onPress: () => void }) {
  return (
    <View style={catalogStyles.back}>
      <Button styles={styles} ghost small icon="ArrowLeft" label="Back to results" disabled={disabled} onPress={onPress} />
    </View>
  );
}

function EndpointInspector({ theme, compact, endpoint, onBack }: {
  theme: Theme;
  compact: boolean;
  endpoint: EndpointRef;
  onBack: () => void;
}) {
  const styles = useMonidStyles(theme);
  const inspect = useRpc(inspectRpc);
  const details = useQuery({
    queryKey: ["monid", "endpoint", endpoint.provider, endpoint.endpoint],
    queryFn: () => inspect(endpoint),
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
  });
  const inspectStatus = details.isError ? (
    <>
      <ErrorText styles={styles}>{`Inspect failed: ${errorMessage(details.error)}`}</ErrorText>
      <Button styles={styles} small label="Inspect again" disabled={details.isFetching} onPress={() => { void details.refetch(); }} />
    </>
  ) : null;

  if (details.data) {
    return (
      <EndpointInputScreen
        theme={theme}
        compact={compact}
        endpoint={details.data}
        styles={styles}
        inspectStatus={inspectStatus}
        inspectFailed={details.isError}
        onBack={onBack}
      />
    );
  }

  return (
    <ScreenBody styles={styles} compact={compact}>
      <BackButton styles={styles} onPress={onBack} />
      <View style={catalogStyles.intro}>
        <Text accessibilityRole="header" style={styles.title}>{endpoint.provider}</Text>
        <Text selectable style={styles.secondaryText}>{endpoint.endpoint}</Text>
      </View>
      {details.isPending ? <InspectorSkeleton styles={styles} /> : inspectStatus}
    </ScreenBody>
  );
}

/** The endpoint's description, facts and price, then the run input card, as placeholders. */
function InspectorSkeleton({ styles }: { styles: Styles }) {
  const pulse = useSkeletonPulse();
  return (
    <SkeletonGroup label="Inspecting endpoint" style={catalogStyles.inspector}>
      <View style={catalogStyles.search}>
        <View>
          <Bone styles={styles} pulse={pulse} />
          <Bone styles={styles} pulse={pulse} width="70%" />
        </View>
        <View style={styles.row}>
          <Bone styles={styles} pulse={pulse} width={64} height={20} line={22} radius={999} />
          <Bone styles={styles} pulse={pulse} width={88} height={10} line={18} />
        </View>
        <View>
          <Bone styles={styles} pulse={pulse} width={120} height={14} line={22} />
          <Bone styles={styles} pulse={pulse} width={56} height={10} line={18} />
        </View>
      </View>
      <View style={styles.card}>
        <Bone styles={styles} pulse={pulse} width="25%" />
        {[0, 1].map((key) => (
          <View key={key} style={catalogStyles.field}>
            <Bone styles={styles} pulse={pulse} width="30%" />
            <Bone styles={styles} pulse={pulse} height={styles.input.minHeight as number} line={0} radius={8} />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

function EndpointInputScreen({ theme, compact, endpoint, styles, inspectStatus, inspectFailed, onBack }: {
  theme: Theme;
  compact: boolean;
  endpoint: EndpointDetails;
  styles: Styles;
  inspectStatus: ReactNode;
  inspectFailed: boolean;
  onBack: () => void;
}) {
  const create = useRpc(quoteRpc);
  const quote = useMutation({ mutationFn: create, retry: false, networkMode: "always" });
  const [draft, setDraft] = useState<ToolInputDraft>(() => {
    const model = toolInputModel(endpoint.inputSchema);
    return model ? { mode: "fields", model, fields: {} } : { mode: "raw", model: null, text: "{}" };
  });
  const [inputError, setInputError] = useState<string | null>(null);
  const [schemaExpanded, setSchemaExpanded] = useState(false);

  function createQuote() {
    if (quote.isPending || !endpoint.estimate || inspectFailed) return;
    const validated = draft.mode === "fields" ? buildFormToolInput(draft.model, draft.fields) : parseRawToolInput(draft.text);
    if (!validated.ok) {
      setInputError(validated.error);
      return;
    }
    setInputError(null);
    quote.mutate({ provider: endpoint.provider, endpoint: endpoint.endpoint, input: validated.value });
  }

  if (quote.data) {
    return (
      <ScreenBody key={quote.data.id} styles={styles} compact={compact}>
        <QuoteCard id={quote.data.id} initialQuote={quote.data} theme={theme} onBack={quote.reset} />
      </ScreenBody>
    );
  }

  return (
    <ScreenBody styles={styles} compact={compact}>
      <BackButton styles={styles} disabled={quote.isPending} onPress={onBack} />
      <View style={catalogStyles.search}>
        <View style={catalogStyles.intro}>
          <Text accessibilityRole="header" style={styles.title}>{endpoint.providerName || endpoint.provider}</Text>
          <Text selectable style={styles.secondaryText}>{endpoint.endpoint}</Text>
        </View>
        {endpoint.description ? <Text style={styles.text}>{endpoint.description}</Text> : null}
        <EndpointFacts endpoint={endpoint} styles={styles} />
        <EndpointCost endpoint={endpoint} styles={styles} />
        {inspectStatus}
        {endpoint.estimate === null && (
          <Notice styles={styles} title="Can't run from Paseo">
            {`Monid doesn't publish a fixed per-call price for this endpoint${endpoint.priceType && endpoint.priceType !== "PER_CALL" ? ` (it uses ${endpoint.priceType.toLowerCase().replaceAll("_", "-")} pricing)` : ""}, so Paseo can't quote it before running.${endpoint.inputSchema !== null ? " You can still read its input schema below." : ""}`}
          </Notice>
        )}
        {endpoint.inputSchema !== null && (
          <>
            <InlineControl styles={styles} icon="Braces" label={schemaExpanded ? "Hide input schema" : "Show input schema"} expanded={schemaExpanded}
              onPress={() => { if (!quote.isPending) setSchemaExpanded((expanded) => !expanded); }} />
            {schemaExpanded && <JsonBlock styles={styles} label="Input schema" value={endpoint.inputSchema} preview />}
          </>
        )}
      </View>
      {(endpoint.estimate !== null || quote.isPending || quote.isError) && (
        <View style={styles.card}>
          <ToolInputForm
            draft={draft}
            onChange={(next) => {
              setDraft(next);
              setInputError(null);
              if (quote.isError) quote.reset();
            }}
            schemaReported={endpoint.inputSchema !== null}
            disabled={quote.isPending}
            theme={theme}
            styles={styles}
          />
          {inputError && <ErrorText styles={styles}>{inputError}</ErrorText>}
          {quote.isError && <ErrorText styles={styles}>{`Could not create quote: ${errorMessage(quote.error)}`}</ErrorText>}
          <View style={[styles.rule, catalogStyles.endpointFooter]}>
            <Text accessibilityLiveRegion="polite" style={[styles.muted, catalogStyles.price]}>
              {quote.isPending ? "Creating your quote. No run has started." : "Creating a quote is free. Running requires your approval."}
            </Text>
            <Button
              styles={styles}
              primary
              label={quote.isPending ? "Creating quote..." : "Create quote"}
              disabled={!endpoint.estimate || inspectFailed || quote.isPending}
              onPress={createQuote}
            />
          </View>
        </View>
      )}
    </ScreenBody>
  );
}
