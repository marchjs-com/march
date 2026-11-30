`Spinner`, "meşgulüm, lütfen bekle" diyen küçük dönen halkadır. Yalnızca CSS ile çizilen tek bir
`<span class="m-loading">`'dir (SVG yok, JavaScript animasyonu yok): dönen, renkli başlı soluk bir halka. Üç sabit
boyutu ve bir de `"em"` boyutu vardır; `"em"` çevresindeki metnin boyutunu ve rengini alır, böylece bir düğmenin ya da
cümlenin içine oturur. Varsayılan olarak ekran okuyucular için adı olan bir durumdur ("Loading"); yanında olanı zaten
söyleyen bir şey varsa `decorative` onu sessiz bir resme çevirir.

## Ne zaman kullanılır

- Sayfanın küçük bir bölümü meşgulse (bir tablo hücresi, kart başlığı, "Kaydediliyor…" metninin yanı): **Spinner**.
- Eylemi süren bir düğme: Button'ın `loading` prop'u; ikonun yerine bir Spinner çizer ve düğmeyi devre dışı bırakır.
  Button'ın içine kendi Spinner'ını koyma.
- Yüklenen bütün bir sayfa, panel ya da kart: **Loader** (metinli, ortalanmış, gecikmeli beliren büyük gösterge).
- Düzeni bilinen içerik yükleniyorsa: **Skeleton**.
- Ölçülebilir miktarı olan iş: **Progress**.

## Nasıl çalışır

`Spinner` bir kez çalışır ve halka öğesini döndürür. `decorative` yoksa `role="status"` ve bir `aria-label` taşır
(senin `label`'ın ya da uygulamanın diline çevrilmiş "Loading"); `decorative` ile `aria-hidden="true"` alır ve rolü
olmaz.

- `size`, `label` ve `class` erişimci olabilir; `color` da. `colors` ve `decorative` bir kez okunur.
- Renk: varsayılan olarak halkanın başı temanın vurgu / birincil rengini, izi ise geçerli metin renginin soluk bir
  tonunu kullanır. `color="success"` (herhangi bir tema belirteci) o renkte tek renkli bir halka boyar.
  `colors="brand"` ya da belirteç listesi halkayı bu renklerin konik geçişiyle boyar; `colors="single"` çok renkli
  temada tek rengi zorlar (HADİ teması göstergeleri varsayılan olarak birkaç renkle boyar).
- `size="em"`: halka 1em genişliğindedir ve başı `currentColor` kullanır; danger bir düğmenin içinde düğmenin metin
  rengini ve boyutunu alır.
- Dönüş bir CSS animasyonudur (tur başına 0.7s; azaltılmış hareket tercihinde yavaşça, 2.4s'de bir tur döner). Temizlenecek zamanlayıcısı
  yoktur; öğeyi kaldırmak onu durdurur.

## Prop'lar

- `size` — `"sm"` (14px), `"md"` (18px, varsayılan), `"lg"` (32px) ya da `"em"` (çevredeki metin).
- `label` — erişilebilir ad. Varsayılan "Loading" (çevrilir). Neyin yüklendiğini söyle: "Yorumlar yükleniyor".
- `decorative` — `true` onu yardımcı teknolojiden gizler (rol yok, etiket yok).
- `color` — halka için tek bir tema renk belirteci (`"brand-orange"`, `"success"`, `"danger"`).
- `colors` — `"brand"`, renk belirteçleri listesi ya da `"single"`.
- `class` — halkaya eklenen sınıflar.

## Örnek

```tsx
import { Spinner } from "march/ui";
import { query } from "march/data";

function Comments(props: { api: { comments(o: { signal: AbortSignal }): Promise<{ id: string; text: string }[]> } }) {
  const comments = query(({ signal }) => props.api.comments({ signal }));
  return <section>
    <h3>
      Comments
      {/* a named status next to the heading while the list refreshes */}
      <If when={comments.refreshing()}>
        <Spinner size="sm" label="Refreshing comments" />
      </If>
    </h3>
    <If when={comments.loading()}>
      {/* the text already says it: the ring is decoration and takes the text's size and colour */}
      <p class="muted"><Spinner decorative size="em" /> Loading comments…</p>
      <Else>
        <For each={comments() ?? []} key="id">{(c) => <p>{c().text}</p>}</For>
      </Else>
    </If>
  </section>;
}
```

## Erişilebilirlik ve klavye

Adı olan bir Spinner, etiketiyle birlikte `role="status"`'tür; belirince ekran okuyucu onu duyurur. Ona neyin
yüklendiğini söyleyen bir etiket ver. Yanındaki görünür metin bunu zaten söylüyorsa ("Yorumlar yükleniyor…") ya da
çevreleyen bölge zaten bir durumsa (Loader, `loading`'li Button), durum iki kez okunmasın diye `decorative` kullan.
Spinner odaklanamaz. Kullanıcı azaltılmış hareket istediğinde temanın genel kuralı CSS animasyonlarını kısaltır, ama halka bunun
dışındadır: yavaşça dönmeye devam eder, böylece yükleme durumu canlı görünür. İşin sürdüğünü yine de etiket (ya da süs
amaçlı halkanın yanındaki metin) söylemelidir.

## Sık yapılan hatalar

- Bir Button'ın içine elle Spinner koymak: Button'da `loading` kullan; düğmeyi devre dışı da bırakır ve `aria-busy`
  yazar.
- Aynı anda çok sayıda adlı gösterge (her tablo satırına bir tane): ekran okuyucu "Loading"i defalarca duyar. Birine ad
  ver, diğerlerini `decorative` yap ya da bölge için tek bir Loader göster.
- Renkli bir yüzeye uydurmak için `color="primary"` kullanmak: dolgulu bir düğmede metin rengini kendiliğinden izleyen
  `size="em"` kullan.
- Bir hatadan sonra Spinner'ı yerinde bırakmak: yerine bir **ErrorBox** ya da satır içi bir mesaj göster.
