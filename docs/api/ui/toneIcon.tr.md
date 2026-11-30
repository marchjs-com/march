`toneIcon(tone)`, bir mesaj tonuna ait ikonu döndürür: `info` → bilgi dairesi, `success` → daire içinde onay işareti,
`warn` → uyarı üçgeni, `danger` → uyarı dairesi, `neutral` → bilgi dairesi. Başka her değer (`undefined`, `null`,
`"primary"`, bir yazım hatası) bilgi dairesine düşer; yani hiçbir zaman boş dönmez. `Alert`'in varsayılan ikonu için
kullandığı tablo budur; bildirimler (toast) de yükseltilmiş bir Alert olduğundan aynı ikonları gösterir.

## Ne zaman kullanılır

Mesaja benzeyen kendi bileşenini (bir şerit, bir alanın altındaki satır içi ipucu, bir kayıt listesindeki durum
satırı) kuruyorsan ve aynı tondaki bir Alert ile aynı ikonu göstermesini istiyorsan kullan. Böylece "warn" uygulamanın
her yerinde aynı görünür. Sıradan bir mesaj için doğrudan `Alert` kullan (o `toneIcon`'u senin yerine çağırır); belirli
bir ikon gerekiyorsa onu doğrudan `march/icons`'tan içe aktar.

## Parametreler

- `tone` — `"info"`, `"success"`, `"warn"`, `"danger"` ya da `"neutral"`; `null` / `undefined` `"info"` sayılır.

## Dönüş değeri

Bir `IconDef`: ikonun verisi (DOM düğümü değil). `march/icons`'taki `<Icon of={…} />` ile çiz ya da ikon alan herhangi
bir prop'a ver (Button, Badge, IconTile üzerinde `icon={toneIcon("warn")}`…). Ton değişince yeniden çağır; fonksiyonun
kendisi reaktif değildir.

## Örnek

```tsx
import { toneIcon } from "march/ui";
import { Icon } from "march/icons";

type Level = "info" | "warn" | "danger";

function LogRow(props: { level: Level; text: string }) {
  // the same icon an Alert of this tone shows; props.level is read inside JSX, so it stays live
  return <li class={`log-row log-${props.level}`}>
    <Icon of={toneIcon(props.level)} label={props.level} />
    <span>{props.text}</span>
  </li>;
}
```

## Sık yapılan hatalar

- Renk beklemek: `toneIcon` yalnızca şekli döndürür. İkonu kendi CSS'inle ya da bir tema belirteciyle renklendir.
- `"primary"` verip farklı bir ikon beklemek: beş tonun dışındakiler bilgi dairesine düşer.
