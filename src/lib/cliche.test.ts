import { describe, expect, it } from "vitest";
import {
  appendColorName,
  buildProductionItems,
  computeAlertLevel,
  consumedPercent,
  formatNumber,
  parseMeters,
  remainingMeters,
  type AlertSettings,
} from "./cliche";

const byRemaining: AlertSettings = {
  alert_mode: "remaining",
  yellow_percent: 70,
  orange_percent: 90,
  yellow_remaining: 250000,
  orange_remaining: 100000,
};
const byPercent: AlertSettings = { ...byRemaining, alert_mode: "percent" };

describe("vida útil", () => {
  it("850.000 m de vida y 600.000 acumulados dejan 250.000 restantes y 70,6 % consumido", () => {
    expect(remainingMeters(600000, 850000)).toBe(250000);
    expect(consumedPercent(600000, 850000)).toBe(70.6);
  });
});

describe("alertas por metros restantes", () => {
  it("avisa en amarillo cuando quedan 250.000 m", () => {
    expect(computeAlertLevel("active", 600000, 850000, byRemaining)).toBe("yellow");
  });
  it("es verde con más de 250.000 m restantes", () => {
    expect(computeAlertLevel("active", 599999, 850000, byRemaining)).toBe("green");
  });
  it("es naranja con 100.000 m restantes o menos", () => {
    expect(computeAlertLevel("active", 750000, 850000, byRemaining)).toBe("orange");
  });
  it("es rojo al alcanzar o superar la vida útil", () => {
    expect(computeAlertLevel("active", 850000, 850000, byRemaining)).toBe("red");
    expect(computeAlertLevel("active", 900000, 850000, byRemaining)).toBe("red");
  });
  it("un cliché retirado no genera alerta de color", () => {
    expect(computeAlertLevel("retired", 900000, 850000, byRemaining)).toBe("retired");
  });
});

describe("alertas por porcentaje consumido", () => {
  it("amarillo desde el 70 %, naranja desde el 90 %", () => {
    expect(computeAlertLevel("active", 69, 100, byPercent)).toBe("green");
    expect(computeAlertLevel("active", 70, 100, byPercent)).toBe("yellow");
    expect(computeAlertLevel("active", 90, 100, byPercent)).toBe("orange");
  });
});

describe("colores duplicados", () => {
  it("un segundo Blanco convierte el primero en Blanco 1 y añade Blanco 2", () => {
    expect(appendColorName(["Cyan", "Blanco"], "Blanco")).toEqual(["Cyan", "Blanco 1", "Blanco 2"]);
  });
  it("un tercer Blanco se numera como Blanco 3", () => {
    expect(appendColorName(["Blanco 1", "Blanco 2"], "Blanco")).toEqual(["Blanco 1", "Blanco 2", "Blanco 3"]);
  });
  it("un color nuevo se añade sin número", () => {
    expect(appendColorName(["Cyan"], "Magenta")).toEqual(["Cyan", "Magenta"]);
  });
});

describe("reparto de metros de una producción", () => {
  const ids = ["c", "m", "y", "k"];
  it("por defecto todos los clichés reciben los metros impresos", () => {
    expect(buildProductionItems(ids, new Set(), {}, 12000)).toEqual(
      ids.map((id) => ({ cliche_id: id, meters: 12000 })),
    );
  });
  it("un cliché excluido no recibe metros", () => {
    const items = buildProductionItems(ids, new Set(["y"]), {}, 12000);
    expect(items.map((i) => i.cliche_id)).toEqual(["c", "m", "k"]);
  });
  it("los metros modificados de un cliché sustituyen al valor general", () => {
    const items = buildProductionItems(ids, new Set(), { k: "8.000" }, 12000);
    expect(items.find((i) => i.cliche_id === "k")?.meters).toBe(8000);
    expect(items.find((i) => i.cliche_id === "c")?.meters).toBe(12000);
  });
});

describe("formato de metros", () => {
  it("lee 850.000 como 850000", () => {
    expect(parseMeters("850.000")).toBe(850000);
    expect(parseMeters("850 000")).toBe(850000);
    expect(parseMeters("abc")).toBeNull();
  });
  it("muestra 850000 como 850.000", () => {
    expect(formatNumber(850000)).toBe("850.000");
    expect(formatNumber(1000)).toBe("1.000");
  });
});
