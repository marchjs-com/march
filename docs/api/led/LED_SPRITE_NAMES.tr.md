`LED_SPRITE_NAMES`, `march/led`'in hazır piksel çizimlerinin listesidir; dizelerden oluşan bir dizi. Her ad
`<PixelSprite sprite="…">` olarak, LedBoard'da `{ emoji: "…" }` sahnesi olarak ve LED metninde (PixelFont, LedBoard,
`layoutText`) `:ad:` belirteci olarak çalışır. Çizimler March'ın kendi çizimleridir; her biri 8 × 8 LED, kendi
paletiyle renkli, ayrıntılar boşluk olarak çizildiği için tek renkli ekranda da okunur.

30 ad: `heart`, `heartbeat`, `smile`, `wink`, `sad`, `laugh`, `star`, `sun`, `moon`, `cloud`, `rain`, `bolt`, `fire`,
`drop`, `note`, `bell`, `check`, `cross`, `arrow-right`, `arrow-left`, `arrow-up`, `arrow-down`, `coffee`, `rocket`,
`flower`, `thumbs-up`, `cat`, `home`, `gift`, `sparkle`. Hareketli olanlar (birden çok kare): `heartbeat`, `rain`,
`fire`, `coffee`, `rocket`, `sparkle`.

## Ne zaman kullanılır

- Mevcut çizimlerin bir seçicisini ya da galerisini kurarken (bir LED tabela düzenleyicisi için emoji menüsü; `defineSprite`
  ile eklediğin çizimler de listeye katılır).
- Kullanıcıdan ya da veriden gelen bir adı göstermeden önce doğrularken: bilinmeyen ad PixelSprite'ta sessizce kalbe
  düşer, LED metninde ise düz metin olarak kalır.

## Nasıl çalışır

Modül yüklenirken hazır çizim tablosundan bir kez hesaplanan düz bir dizidir. Reaktif değildir ve `defineSprite` ile
güncellenmez: sonradan kaydettiğin çizimler her yerde adıyla çalışır ama bu listede yer almaz. Böyle bir listeye
ihtiyacın varsa `defineSprite` çağrılarının yanında kendi listeni tut.

## Örnek

```tsx
import { For } from "march";
import { PixelSprite, LED_SPRITE_NAMES } from "march/led";
import { Button } from "march/ui";

function EmojiPicker(props: { onPick: (name: string) => void }) {
  return <div class="emoji-grid">
    <For each={LED_SPRITE_NAMES}>{(name) =>
      <Button variant="ghost" title={name()} on:click={() => props.onPick(name())}>
        <PixelSprite sprite={name()} pitch={4} bloom={false} label={name()} />
      </Button>}
    </For>
  </div>;
}
```

## Sık yapılan hatalar

- Bir çizimi "kaydetmek" için diziye eleman eklemek: bu yalnız listeyi değiştirir. `defineSprite` kullan.
- `defineSprite` ile eklenen çizimin burada görünmesini beklemek.
