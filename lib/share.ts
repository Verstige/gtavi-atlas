/**
 * Shareable wallet card.
 *
 * The in-game HUD puts your money in the top right of the screen: a green
 * wallet for pocket cash, a purple "b" for BuckMe. This renders the same
 * readout onto a canvas so it can be shared as an image.
 *
 * The typeface is deliberately a system stack rather than Rockstar's
 * Pricedown, which is proprietary. The condensed proportions are
 * approximated with a horizontal scale instead.
 */

import { formatGameBalance } from "./buckme";

export type ShareCardData = {
  cash: number;
  buckMe: number;
  familySavings: number;
  careerPercent: number;
  chapterLabel: string;
  tierLabel: string;
  tierAccent: string;
};

const CASH_GREEN = "#6ee06e";
const BUCKME_PURPLE = "#b07ae8";
const PINK = "#ff4f92";
const TEAL = "#22d3c5";
const INK = "#0b0f16";

const W = 1200;
const H = 675;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draws a condensed, heavy numeral the way the game HUD does.
 *
 * The scale is applied around the text's own origin so the right-aligned
 * money readout stays flush with the right edge.
 */
function hudText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "right",
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.9, 1);
  ctx.font = `800 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";

  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);

  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function hudLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "right",
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.94, 1);
  ctx.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** The green wallet glyph the game uses for pocket cash. */
function drawWallet(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = CASH_GREEN;
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  roundRect(ctx, 0, size * 0.18, size * 1.25, size * 0.78, size * 0.14);
  ctx.fill();
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "rgba(11,15,22,0.85)";
  roundRect(ctx, size * 0.78, size * 0.42, size * 0.4, size * 0.3, size * 0.08);
  ctx.fill();
  ctx.restore();
}

/** The purple BuckMe "b". */
function drawBuckMe(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = BUCKME_PURPLE;
  ctx.beginPath();
  ctx.arc(size * 0.45, size * 0.5, size * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = INK;
  ctx.font = `800 ${size * 0.72}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("b", size * 0.45, size * 0.54);
  ctx.restore();
}

/** Renders the wallet readout to a PNG blob. */
export async function renderWalletCard(data: ShareCardData): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0d1119");
  bg.addColorStop(0.55, "#12141f");
  bg.addColorStop(1, "#1a1020");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Neon accents, GTA VI's dusk palette.
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = PINK;
  ctx.beginPath();
  ctx.arc(W * 0.12, H * 0.08, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.arc(W * 0.94, H * 0.96, 280, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Header
  hudText(ctx, "LEONIDA ATLAS", 72, 92, 34, "#ffffff", "left");
  hudLabel(ctx, "GTA VI COMPANION MAP", 72, 122, 17, "rgba(255,255,255,0.55)", "left");

  ctx.fillStyle = PINK;
  ctx.fillRect(72, 138, 92, 5);
  ctx.fillStyle = TEAL;
  ctx.fillRect(170, 138, 46, 5);

  // Money rows, right aligned like the in-game HUD.
  const right = W - 72;

  drawWallet(ctx, right - 620, 196, 54);
  hudLabel(ctx, "CASH ON HAND", right - 548, 214, 17, "rgba(255,255,255,0.62)", "left");
  hudText(ctx, formatGameBalance(data.cash), right, 262, 76, CASH_GREEN);

  drawBuckMe(ctx, right - 620, 300, 54);
  hudLabel(ctx, "BUCKME CHECKING", right - 548, 318, 17, "rgba(255,255,255,0.62)", "left");
  hudText(ctx, formatGameBalance(data.buckMe), right, 366, 76, BUCKME_PURPLE);

  if (data.familySavings > 0) {
    hudLabel(ctx, "FAMILY SAVINGS", right, 404, 17, "rgba(255,255,255,0.62)");
    hudText(ctx, formatGameBalance(data.familySavings), right, 442, 40, "#ffd76e");
  }

  // Footer strip
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, H - 108, W, 108);

  hudLabel(ctx, "CAREER", 72, H - 66, 16, "rgba(255,255,255,0.5)", "left");
  hudText(ctx, `${data.careerPercent}%`, 72, H - 26, 42, TEAL, "left");

  hudLabel(ctx, "CHAPTER", 330, H - 66, 16, "rgba(255,255,255,0.5)", "left");
  hudLabel(ctx, data.chapterLabel, 330, H - 30, 24, "#ffffff", "left");

  hudLabel(ctx, "BUCKME TIER", 700, H - 66, 16, "rgba(255,255,255,0.5)", "left");
  hudLabel(ctx, data.tierLabel, 700, H - 30, 24, data.tierAccent, "left");

  // The disclaimer sits on its own line at the far right so it cannot
  // collide with the tier label.
  hudLabel(
    ctx,
    "Manually entered · stored on this device",
    right,
    H - 66,
    15,
    "rgba(255,255,255,0.38)",
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export type ShareResult = "shared" | "copied" | "downloaded" | "unsupported" | "cancelled";

/**
 * Shares the wallet readout.
 *
 * Prefers a PNG through the native share sheet, which is what makes the
 * result look like the game. Falls back to plain text, then to a download.
 */
export async function shareWallet(data: ShareCardData): Promise<ShareResult> {
  const summary = [
    `Leonida Atlas — GTA VI companion map`,
    `Cash on hand: ${formatGameBalance(data.cash)}`,
    `BuckMe Checking: ${formatGameBalance(data.buckMe)}`,
    data.familySavings > 0
      ? `Family Savings: ${formatGameBalance(data.familySavings)}`
      : null,
    `Career: ${data.careerPercent}% — ${data.chapterLabel}`,
    `BuckMe tier: ${data.tierLabel}`,
  ]
    .filter(Boolean)
    .join("\n");

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    typeof navigator.share === "function";

  if (canShareFiles) {
    const blob = await renderWalletCard(data);
    if (blob) {
      const file = new File([blob], "leonida-wallet.png", { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "Leonida Atlas",
            text: summary,
          });
          return "shared";
        } catch (error) {
          if ((error as Error)?.name === "AbortError") return "cancelled";
        }
      }
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Leonida Atlas", text: summary });
      return "shared";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "cancelled";
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(summary);
      return "copied";
    } catch {
      /* fall through to download */
    }
  }

  if (typeof document !== "undefined") {
    const blob = await renderWalletCard(data);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "leonida-wallet.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return "downloaded";
    }
  }

  return "unsupported";
}
