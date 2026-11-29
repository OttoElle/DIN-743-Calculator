/**
 * Schematische Skizzen der Kerbformen (obere Wellenhälfte, nicht maßstäblich) mit den einzugebenden Maßen.
 */
import type { Notch } from '../core';
import { fmt } from './format';

const W = 320;
const H = 170;
const AX = 150; // Lage der Mittellinie
const YD = 40; // Oberkante großer Durchmesser
const Yd = 80; // Oberkante kleiner Durchmesser

function Dia({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <line className="dim" x1={x} x2={x} y1={AX} y2={y + 1} markerEnd="url(#arr)" />
      <text className="dim-text" x={x + 5} y={(AX + y) / 2 + 4}>{label}</text>
    </g>
  );
}

function Label({ x, y, text, anchor = 'start' }: { x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end' }) {
  return <text className="dim-text" x={x} y={y} textAnchor={anchor}>{text}</text>;
}

const v = (x: number) => fmt(x, 2);

export function NotchSketch({ notch, d }: { notch: Notch; d: number }) {
  const content = body(notch, d);
  if (!content) return null;
  return (
    <svg className="sketch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Skizze der Kerbform">
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
        </marker>
      </defs>
      {content}
      <line className="axis" x1={4} x2={W - 4} y1={AX} y2={AX} />
    </svg>
  );
}

function body(n: Notch, d: number) {
  switch (n.kind) {
    case 'absatz': {
      const xs = 150;
      const r = 18;
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H${xs} V${Yd - r} A${r},${r} 0 0 0 ${xs + r},${Yd} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label={`⌀D = ${v(n.D)}`} />
          <Dia x={240} y={Yd} label={`⌀d = ${v(d)}`} />
          <line className="dim" x1={xs + r} y1={Yd - r} x2={xs + r - r * 0.7} y2={Yd - r * 0.3} markerEnd="url(#arr)" />
          <Label x={xs + r + 4} y={Yd - r - 2} text={`r = ${v(n.r)}`} />
          <line className="dim" x1={xs - 30} x2={xs - 30} y1={YD} y2={Yd} />
          <line className="dim" x1={xs - 36} x2={xs} y1={Yd} y2={Yd} strokeDasharray="2 2" />
          <Label x={xs - 34} y={(YD + Yd) / 2 + 4} text={`t = ${v((n.D - d) / 2)}`} anchor="end" />
        </>
      );
    }
    case 'freistich': {
      const xs = 130;
      const yg = 92;
      const r = 10;
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H${xs} V${yg - r} A${r},${r} 0 0 0 ${xs + r},${yg} H${xs + 34} L${xs + 70},${Yd} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label={`⌀D = ${v(n.D)}`} />
          <Dia x={xs + 22} y={yg} label="" />
          <Label x={xs + 26} y={yg + 26} text={`⌀d = ${v(d)}`} />
          <Dia x={260} y={Yd} label="⌀D₁" />
          <Label x={xs + 4} y={yg - 16} text={`r = ${v(n.r)}`} />
          <line className="dim" x1={xs - 20} x2={xs - 20} y1={YD} y2={yg} />
          <line className="dim" x1={xs - 26} x2={xs} y1={yg} y2={yg} strokeDasharray="2 2" />
          <Label x={xs - 24} y={(YD + yg) / 2 - 6} text={`t = ${v((n.D - d) / 2)}`} anchor="end" />
        </>
      );
    }
    case 'rundnut': {
      const xc = 160;
      const r = 22;
      const yg = 92;
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H${xc - r} V${yg - r} A${r},${r} 0 0 0 ${xc + r},${yg - r} V${YD} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label={`⌀D = ${v(n.D)}`} />
          <Dia x={xc} y={yg} label="" />
          <Label x={xc + 5} y={yg + 24} text={`⌀d = ${v(d)}`} />
          <Label x={xc + r + 6} y={yg - 6} text={`r = ${v(n.r)}`} />
          <line className="dim" x1={260} x2={260} y1={YD} y2={yg} />
          <line className="dim" x1={xc + r} x2={266} y1={yg} y2={yg} strokeDasharray="2 2" />
          <Label x={264} y={(YD + yg) / 2 + 4} text={`t = ${v((n.D - d) / 2)}`} />
        </>
      );
    }
    case 'rechtecknut': {
      const x1 = 150;
      const m = 26;
      const yg = 70;
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H${x1} V${yg} H${x1 + m} V${YD} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label={`⌀D = ${v(n.D)}`} />
          <Dia x={x1 + m / 2} y={yg} label="" />
          <Label x={x1 + m / 2 + 5} y={yg + 40} text={`⌀d = ${v(d)}`} />
          <line className="dim" x1={x1} x2={x1 + m} y1={YD - 14} y2={YD - 14} markerStart="url(#arr)" markerEnd="url(#arr)" />
          <Label x={x1 + m / 2} y={YD - 20} text={`m = ${v(n.m)}`} anchor="middle" />
          <circle className="mark" cx={x1 + 1} cy={yg - 1} r={5} />
          <Label x={x1 - 8} y={yg + 4} text={`r = ${v(n.r)}`} anchor="end" />
          <Label x={x1 + m + 8} y={(YD + yg) / 2 + 4} text={`t = ${v((n.D - d) / 2)}`} />
        </>
      );
    }
    case 'querbohrung': {
      const xc = 160;
      const w = 24;
      const x0 = xc - w / 2;
      // sichtbare Bohrungswand hinter der Schnittebene: Zylinderschattierung mit nach außen dichteren Linien
      const linien = [0.08, 0.2, 0.38, 0.62, 0.8, 0.92].map((f) => x0 + f * w);
      return (
        <>
          <rect className="bore" x={x0} y={YD} width={w} height={AX - YD} />
          {linien.map((x) => (
            <line key={x} className="bore-line" x1={x} x2={x} y1={YD} y2={AX} />
          ))}
          <path className="body" d={`M10,${AX} V${YD} H${x0} V${AX} Z M${xc + w / 2},${AX} V${YD} H310 V${AX} Z`} />
          <line className="dim" x1={x0} x2={xc + w / 2} y1={YD - 14} y2={YD - 14} markerStart="url(#arr)" markerEnd="url(#arr)" />
          <Label x={xc} y={YD - 20} text={`⌀dL = ${v(n.dL)}`} anchor="middle" />
          <Dia x={60} y={YD} label={`⌀d = ${v(d)}`} />
        </>
      );
    }
    case 'passfeder': {
      return (
        <>
          <rect className="hub" x={110} y={14} width={130} height={YD - 14 + 1} />
          <path className="body" d={`M10,${AX} V${YD} H120 V${YD + 14} H230 V${YD} H310 V${AX} Z`} />
          <rect x={120} y={YD - 8} width={110} height={22} fill="none" stroke="#8792a2" strokeDasharray="3 2" />
          <Label x={175} y={30} text="Nabe" anchor="middle" />
          <Dia x={60} y={YD} label={`⌀d = ${v(d)}`} />
          <circle className="mark" cx={110} cy={YD} r={7} />
          <circle className="mark" cx={240} cy={YD} r={7} />
          <Label x={175} y={YD + 32} text={n.anzahl === 2 ? 'zwei Passfedern' : 'Passfeder'} anchor="middle" />
        </>
      );
    }
    case 'pressverband':
      return (
        <>
          <rect className="hub" x={110} y={14} width={130} height={YD - 14} />
          <path className="body" d={`M10,${AX} V${YD} H310 V${AX} Z`} />
          <Label x={175} y={32} text="Nabe (Übermaß)" anchor="middle" />
          <Dia x={60} y={YD} label={`⌀d = ${v(d)}`} />
          <circle className="mark" cx={110} cy={YD} r={7} />
          <circle className="mark" cx={240} cy={YD} r={7} />
        </>
      );
    case 'keilwelle': {
      // Längsschnitt: Verzahnung läuft axial, Kopfkreis als Körperkante, Fußkreis als dünne Linie
      const yTip = YD;
      const yRoot = YD + 16;
      const x1 = 110;
      return (
        <>
          <path className="body" d={`M10,${AX} V${yTip} H310 V${AX} Z`} />
          <path className="teeth" d={`M${x1 - 20},${yTip} Q${x1 - 4},${yRoot} ${x1 + 16},${yRoot} H310 V${yTip} Z`} />
          <path className="root-line" d={`M${x1 - 20},${yTip} Q${x1 - 4},${yRoot} ${x1 + 16},${yRoot} H310`} />
          <Label x={(x1 + 310) / 2} y={yTip - 6} text="Verzahnung (axial)" anchor="middle" />
          <Label x={x1 - 24} y={yTip - 6} text="Auslauf" anchor="end" />
          <Dia x={200} y={yRoot} label={`⌀d = ${v(d)}`} />
          <Label x={205} y={122} text="(Fußkreis)" />
        </>
      );
    }
    case 'spitzkerbe': {
      const xc = 160;
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H${xc - 16} L${xc},${Yd} L${xc + 16},${YD} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label="⌀D" />
          <Dia x={xc} y={Yd} label="" />
          <Label x={xc + 5} y={Yd + 30} text={`⌀d = ${v(d)}`} />
          <Label x={xc + 22} y={YD + 16} text="60°" />
        </>
      );
    }
    case 'none':
      return (
        <>
          <path className="body" d={`M10,${AX} V${YD} H310 V${AX} Z`} />
          <Dia x={60} y={YD} label={`⌀d = ${v(d)}`} />
        </>
      );
    default:
      return null;
  }
}
