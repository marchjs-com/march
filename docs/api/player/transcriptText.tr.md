`transcriptText(paragraphs, name?)`, döküm paragraflarını düz metin olarak yazar; her paragraf için bir blok, hepsi zamanı ve konuşanıyla başlar: `[0:12] Mert: Programa hoş geldiniz.` `TranscriptView`'un kopyala düğmesinin panoya koyduğu budur.

## Ne zaman kullanılır

- Bir dökümü metin olarak kopyalamak ya da indirmek.
- Bir dökümü e-postaya, nota ya da isteme koymak.
- Altyazı biçimleri (SRT, WebVTT, JSON) için `march/captions` dışa aktarıcılarını kullanın.

## Parametreler

- `paragraphs`: `buildParagraphs()`'tan gelen `TranscriptParagraph[]`.
- `name`: bir konuşan kimliğini yazdırılacak ada çeviren işlev, varsayılan kimliğin kendisi. `SPEAKER_00` değerini "Mert"e çevirmek için kullanın.

## Dönüş değeri

Bir metin. Her paragraf `[damga] Ad: metin` biçimindedir; paragrafın konuşanı yoksa konuşan kısmı atlanır. Paragraflar boş satırla ayrılır. Damga `stamp()` ile (aşağı yuvarlanmış) yapılır.

## Örnek

```tsx
import { buildParagraphs, transcriptText } from "march/player";

const { paras } = buildParagraphs([
  { start: 12, end: 15, text: "Welcome to the show.", speaker: "SPEAKER_00" },
  { start: 16, end: 19, text: "Thanks.", speaker: "SPEAKER_01" },
]);

const names: Record<string, string> = { SPEAKER_00: "Mert", SPEAKER_01: "Ece" };
transcriptText(paras, (id) => names[id] ?? id);
// "[0:12] Mert: Welcome to the show.\n\n[0:16] Ece: Thanks."
```

## Sık yapılan hatalar

- Tanıyıcı kimlikleri için `name` vermeyi unutmak: kişinin adı yerine `SPEAKER_00` kopyalanır.
- Zaman aralığı beklemek: yalnız her paragrafın başlangıcı yazılır.
