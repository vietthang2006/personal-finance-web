import { useMemo, useState } from "react";
import { formatCompactNumber } from "@/shared/lib/formatMoney";

const NODE_WIDTH = 12;
const NODE_GAP = 34;
const MIN_LABEL_GAP = 50;
const PAD_X = 36;
const PAD_Y = 40;
const MIN_NODE_HEIGHT = 10;

function truncateLabel(text, maxChars = 22) {
  const str = String(text ?? "");
  if (str.length <= maxChars) return str;
  return `${str.slice(0, maxChars - 1)}…`;
}

function formatPct(pct) {
  if (typeof pct !== "number" || !Number.isFinite(pct) || pct <= 0) return "";
  if (pct < 0.1) return "<0.1%";
  return `${pct.toFixed(1).replace(/\.0$/, "")}%`;
}

/**
 * Compute deterministic multi-column Sankey layout coordinates.
 */
function computeSankeyLayout(nodes, links, columnCount, width, height) {
  if (!nodes.length || columnCount <= 0) {
    return { positionedNodes: [], positionedLinks: [], svgHeight: height };
  }

  const columns = Array.from({ length: columnCount }, () => []);
  nodes.forEach((n) => {
    const colIdx = Math.max(0, Math.min(columnCount - 1, n.column ?? 0));
    columns[colIdx].push(n);
  });

  const maxColCount = Math.max(...columns.map((c) => c.length), 1);
  // Reserve generous vertical room so 2-line labels have airy breathing space even with many nodes
  const minNeededForLabels = maxColCount * (MIN_LABEL_GAP + 14) + PAD_Y * 2;
  const svgHeight = Math.max(height, minNeededForLabels);
  const usableHeight = svgHeight - PAD_Y * 2;
  const usableWidth = width - PAD_X * 2 - NODE_WIDTH;

  // Compute global scale (px per unit value) across all columns so node heights are proportional
  let scale = Infinity;
  columns.forEach((colNodes) => {
    if (colNodes.length === 0) return;
    const totalVal = colNodes.reduce((acc, n) => acc + Math.max(0, n.value || 0), 0);
    if (totalVal <= 0) return;
    const avail = Math.max(100, usableHeight - (colNodes.length - 1) * NODE_GAP);
    const colScale = avail / totalVal;
    if (colScale < scale) scale = colScale;
  });

  if (!Number.isFinite(scale) || scale <= 0) {
    scale = 1;
  }

  const nodeById = new Map();
  const positionedNodes = [];

  columns.forEach((colNodes, colIdx) => {
    if (colNodes.length === 0) return;

    const x =
      columnCount === 1
        ? PAD_X + usableWidth / 2
        : PAD_X + (usableWidth * colIdx) / (columnCount - 1);

    // Compute raw heights with min floor
    const rawHeights = colNodes.map((n) =>
      Math.max(MIN_NODE_HEIGHT, (n.value || 0) * scale)
    );
    // Ensure small adjacent bars have enough gap so their 2-line labels never collide
    const perGap = colNodes.map((_n, idx) => {
      if (idx === colNodes.length - 1) return 0;
      const avgPairH = (rawHeights[idx] + rawHeights[idx + 1]) / 2;
      return Math.max(NODE_GAP, MIN_LABEL_GAP - avgPairH + 4);
    });
    const totalGaps = perGap.reduce((a, b) => a + b, 0);
    const rawTotalH = rawHeights.reduce((a, b) => a + b, 0) + totalGaps;

    // Normalize if needed so column stays strictly within usableHeight
    const shrink =
      rawTotalH > usableHeight && rawTotalH > 0 ? usableHeight / rawTotalH : 1;
    const finalHeights = rawHeights.map((h) => Math.max(5, h * shrink));
    const finalGaps = perGap.map((g) => g * shrink);
    const totalColH =
      finalHeights.reduce((a, b) => a + b, 0) +
      finalGaps.reduce((a, b) => a + b, 0);

    let cursorY = PAD_Y + Math.max(0, (usableHeight - totalColH) / 2);

    const colPositioned = colNodes.map((n, idx) => {
      const h = finalHeights[idx];
      const pos = {
        ...n,
        x,
        y: cursorY,
        labelY: cursorY + h / 2,
        width: NODE_WIDTH,
        height: h,
        outOffset: 0,
        inOffset: 0,
      };
      cursorY += h + finalGaps[idx];
      return pos;
    });

    // Guarantee zero label overlap with forward + backward relaxation pass
    for (let i = 1; i < colPositioned.length; i += 1) {
      const prev = colPositioned[i - 1];
      const curr = colPositioned[i];
      if (curr.labelY - prev.labelY < MIN_LABEL_GAP) {
        curr.labelY = prev.labelY + MIN_LABEL_GAP;
      }
    }
    const maxLabelY = svgHeight - PAD_Y + 8;
    if (
      colPositioned.length > 0 &&
      colPositioned[colPositioned.length - 1].labelY > maxLabelY
    ) {
      colPositioned[colPositioned.length - 1].labelY = maxLabelY;
      for (let i = colPositioned.length - 2; i >= 0; i -= 1) {
        const next = colPositioned[i + 1];
        const curr = colPositioned[i];
        if (next.labelY - curr.labelY < MIN_LABEL_GAP) {
          curr.labelY = next.labelY - MIN_LABEL_GAP;
        }
      }
    }

    colPositioned.forEach((pos) => {
      nodeById.set(pos.id, pos);
      positionedNodes.push(pos);
    });
  });

  // Compute source/target total outgoing & incoming values for exact ribbon proportions
  const outTotals = new Map();
  const inTotals = new Map();
  links.forEach((l) => {
    if (!l || l.value <= 0) return;
    outTotals.set(l.source, (outTotals.get(l.source) || 0) + l.value);
    inTotals.set(l.target, (inTotals.get(l.target) || 0) + l.value);
  });

  const positionedLinks = [];
  links.forEach((l) => {
    if (!l || l.value <= 0) return;
    const src = nodeById.get(l.source);
    const tgt = nodeById.get(l.target);
    if (!src || !tgt) return;

    const srcTotal = outTotals.get(l.source) || l.value;
    const tgtTotal = inTotals.get(l.target) || l.value;

    const srcRibbonH = Math.max(1.5, (l.value / srcTotal) * src.height);
    const tgtRibbonH = Math.max(1.5, (l.value / tgtTotal) * tgt.height);

    const sy0 = src.y + src.outOffset;
    const sy1 = Math.min(src.y + src.height, sy0 + srcRibbonH);
    src.outOffset += srcRibbonH;

    const ty0 = tgt.y + tgt.inOffset;
    const ty1 = Math.min(tgt.y + tgt.height, ty0 + tgtRibbonH);
    tgt.inOffset += tgtRibbonH;

    const x0 = src.x + src.width;
    const x1 = tgt.x;
    const mx = (x0 + x1) / 2;

    const path = [
      `M ${x0.toFixed(1)} ${sy0.toFixed(1)}`,
      `C ${mx.toFixed(1)} ${sy0.toFixed(1)}, ${mx.toFixed(1)} ${ty0.toFixed(1)}, ${x1.toFixed(1)} ${ty0.toFixed(1)}`,
      `L ${x1.toFixed(1)} ${ty1.toFixed(1)}`,
      `C ${mx.toFixed(1)} ${ty1.toFixed(1)}, ${mx.toFixed(1)} ${sy1.toFixed(1)}, ${x0.toFixed(1)} ${sy1.toFixed(1)}`,
      "Z",
    ].join(" ");

    positionedLinks.push({
      ...l,
      path,
      midX: mx,
      midY: (sy0 + sy1 + ty0 + ty1) / 4,
    });
  });

  return { positionedNodes, positionedLinks, svgHeight };
}

export default function SankeyChart({
  nodes = [],
  links = [],
  columnCount = 3,
  currency = "VND",
  lang = "vi",
  selectedNodeId = null,
  onSelectNode,
  onHoverItem,
  ariaLabel = "Sơ đồ dòng tiền",
  minHeight = 400,
}) {
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [hoveredLinkId, setHoveredLinkId] = useState(null);

  const svgWidth = Math.max(1080, columnCount * 330);

  const { positionedNodes, positionedLinks, svgHeight } = useMemo(
    () => computeSankeyLayout(nodes, links, columnCount, svgWidth, minHeight),
    [nodes, links, columnCount, svgWidth, minHeight]
  );

  // Determine connected highlight set
  const connected = useMemo(() => {
    const activeNodeId = hoveredNodeId || selectedNodeId;
    if (!activeNodeId && !hoveredLinkId) {
      return null;
    }
    const nodeIds = new Set();
    const linkIds = new Set();

    if (hoveredLinkId) {
      const link = positionedLinks.find((l) => l.id === hoveredLinkId);
      if (link) {
        linkIds.add(link.id);
        nodeIds.add(link.source);
        nodeIds.add(link.target);
      }
      return { nodeIds, linkIds };
    }

    if (activeNodeId) {
      nodeIds.add(activeNodeId);
      positionedLinks.forEach((l) => {
        if (l.source === activeNodeId || l.target === activeNodeId) {
          linkIds.add(l.id);
          nodeIds.add(l.source);
          nodeIds.add(l.target);
        }
      });
    }
    return { nodeIds, linkIds };
  }, [hoveredNodeId, hoveredLinkId, selectedNodeId, positionedLinks]);

  function handlePointerMove(e, type, item) {
    if (!onHoverItem) return;
    onHoverItem({
      type,
      item,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  }

  function handlePointerLeave() {
    setHoveredNodeId(null);
    setHoveredLinkId(null);
    if (onHoverItem) onHoverItem(null);
  }

  return (
    <div className="relative w-full overflow-x-auto pb-2">
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ minWidth: `${Math.min(svgWidth, 960)}px` }}
        className="h-auto w-full select-none"
        onMouseLeave={handlePointerLeave}
      >
        {/* Flow Ribbons */}
        <g>
          {positionedLinks.map((link) => {
            const isHighlighted = connected ? connected.linkIds.has(link.id) : false;
            const isDimmed = connected ? !isHighlighted : false;
            const fillOpacity = isHighlighted ? 0.52 : isDimmed ? 0.08 : 0.24;

            return (
              <path
                key={link.id}
                d={link.path}
                fill={link.color}
                fillOpacity={fillOpacity}
                className="cursor-pointer transition-[fill-opacity] duration-150"
                onMouseEnter={(e) => {
                  setHoveredNodeId(null);
                  setHoveredLinkId(link.id);
                  handlePointerMove(e, "link", link);
                }}
                onMouseMove={(e) => handlePointerMove(e, "link", link)}
                onMouseLeave={handlePointerLeave}
              />
            );
          })}
        </g>

        {/* Nodes + Labels */}
        <g>
          {positionedNodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isHighlighted = connected ? connected.nodeIds.has(node.id) : false;
            const isDimmed = connected ? !isHighlighted : false;
            const isLastCol = node.column === columnCount - 1 && columnCount > 1;
            const labelX = isLastCol ? node.x - 16 : node.x + node.width + 16;
            const textAnchor = isLastCol ? "end" : "start";
            const midY = node.labelY ?? node.y + node.height / 2;
            const pctStr = formatPct(node.shareOfParent);
            const compactAmt =
              currency === "VND"
                ? `${formatCompactNumber(node.decimal, lang)} ₫`
                : `${formatCompactNumber(node.decimal, lang)} ${currency}`;
            const canSelect = Boolean(node.filterSpec && onSelectNode);

            return (
              <g
                key={node.id}
                role={canSelect ? "button" : undefined}
                tabIndex={canSelect ? 0 : undefined}
                aria-label={`${node.label}: ${compactAmt}${pctStr ? ` (${pctStr})` : ""}`}
                aria-pressed={canSelect ? isSelected : undefined}
                className={[
                  canSelect ? "cursor-pointer focus:outline-none" : "cursor-default",
                  "transition-opacity duration-150",
                ].join(" ")}
                style={{ opacity: isDimmed ? 0.28 : 1 }}
                onMouseEnter={(e) => {
                  setHoveredLinkId(null);
                  setHoveredNodeId(node.id);
                  handlePointerMove(e, "node", node);
                }}
                onMouseMove={(e) => handlePointerMove(e, "node", node)}
                onMouseLeave={handlePointerLeave}
                onClick={() => {
                  if (canSelect) onSelectNode(node);
                }}
                onKeyDown={(e) => {
                  if (canSelect && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelectNode(node);
                  }
                }}
              >
                {/* Invisible wider hit target for thin nodes */}
                <rect
                  x={node.x - 6}
                  y={node.y - 4}
                  width={node.width + 12}
                  height={Math.max(node.height + 8, 22)}
                  fill="transparent"
                />

                {/* Selected outline ring */}
                {isSelected && (
                  <rect
                    x={node.x - 3}
                    y={node.y - 3}
                    width={node.width + 6}
                    height={node.height + 6}
                    rx={4}
                    fill="none"
                    stroke="var(--color-brand)"
                    strokeWidth={2}
                  />
                )}

                {/* Vertical Node Bar */}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={3}
                  fill={node.color}
                />

                {/* Label & Percentage */}
                <text
                  x={labelX}
                  y={midY - 3}
                  textAnchor={textAnchor}
                  dominantBaseline="auto"
                  fill="var(--color-ink-primary)"
                  className="font-ui text-[12px] font-medium"
                >
                  {truncateLabel(node.label, columnCount >= 5 ? 18 : 22)}
                </text>
                <text
                  x={labelX}
                  y={midY + 12}
                  textAnchor={textAnchor}
                  dominantBaseline="auto"
                  fill="var(--color-ink-muted)"
                  className="font-technical text-[11px] font-normal tabular-nums"
                >
                  {compactAmt}
                  {pctStr ? ` · ${pctStr}` : ""}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
