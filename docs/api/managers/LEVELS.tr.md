`LEVELS`, günlük düzeylerinin en ayrıntılıdan en az ayrıntılıya sıralı listesidir: `["debug", "info", "warn", "error"]`.
Günlük yöneticisi düzeyleri bu listedeki konumlarına göre karşılaştırır: bir ileti, düzeyi yapılandırılmış asgari düzeyde ya
da ondan sonra geliyorsa yazılır.

## Ne zaman kullanılır

- Günlük paneli ya da ayarlar sayfası için düzey seçici yapmak.
- İki düzeyi kendiniz karşılaştırmak, örneğin yalnızca `warn` ve üstünü isteyen özel bir taşıyıcıda.
- Günlük yazmak için gerekmez: `logger().info(...)` çağırın; asgari düzey için `configureLog({ level: "warn" })` ya da
  `logger().setLevel("warn")` kullanın.

## Nasıl çalışır

`readonly Level[]` tipinde salt okunur bir dizidir; `Level` `"debug" | "info" | "warn" | "error"` değerlerinden biridir.
İndeks sıradır: `debug` 0, `error` 3'tür. Yöneticinin denetimi "ileti düzeyinin sırası güncel düzeyin sırasından küçük
değil" şeklindedir; yani düzey `"warn"` iken yalnızca `warn` ve `error` geçer. Varsayılan düzey `"info"`'dur.

## Örnek

```tsx
import { LEVELS, logger, type Level, type Transport } from "march/managers";

// a select that changes the minimum level at run time
export function LevelPicker() {
  return (
    <select on:change={(e) => logger().setLevel((e.target as HTMLSelectElement).value as Level)}>
      <For each={LEVELS}>{(l) => <option value={l()}>{l()}</option>}</For>
    </select>
  );
}

// a transport that keeps only warnings and errors
const rank = (l: Level) => LEVELS.indexOf(l);
export const alerts: Transport = {
  name: "alerts",
  write: (e) => { if (rank(e.level) >= rank("warn")) sendToPager(e); },
};
```

## Sık yapılan hatalar

- Sırayı değiştirmek ya da diziyi değiştirmek: yönetici bu sıraya dayanır. Sabit sayın.
- Düzey adlarını metin olarak karşılaştırmak (`"warn" > "error"` alfabetiktir); `LEVELS` içindeki indekslerini
  karşılaştırın.
