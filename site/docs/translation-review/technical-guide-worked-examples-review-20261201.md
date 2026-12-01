# Supplemental technical example semantic review — 2026-12-01
Source component blob: `228734a22279638b35bca3be75ce8cd6de4180f8`  
Revised supplemental draft blob: `39c5dc3f330dd83ae31c3e1db6dbe5a148a53c06`

## Scope and method
Read the exact EN/TR rendered example source and all eight draft-language entries. Compared meaning paragraph by paragraph, including headings, contextual links and the two new UI labels. This is a same-assistant textual review, not an independent translator, a mechanical safety assessment, executed automated validation, or publication approval.

All eight target drafts retain the following source distinctions:
- 80 kW engine power and 60 kW implement PTO demand are different measurement points. The illustrative 20 kW subtraction is not available PTO reserve.
- 62 kW only supports the illustrative 2 kW nominal difference under the required speed and applicable operating conditions. The result is not safety approval or compatibility certification; the load, implement, manuals and manufacturer limits still matter.
- 540 rpm demand and documentation for 1,000 rpm do not establish output at 540 rpm. No substitution of 540, 540E or 1,000 rpm on the basis of power alone. Exact implement, shaft, permitted setting and both manufacturers' manuals remain relevant.
- No fictional field test, real tractor performance claim, or operating authorization.

| Locale | Terminology and review |
| --- | --- |
| de | Zapfwelle, U/min; clarified exact implement model and joint consideration of conditions. |
| fr | Prise de force, tr/min; clarified subtraction order and conjunctive checking. |
| es | Toma de fuerza, régimen; hypothetical values and prohibitions preserved. |
| pt-br | Tomada de potência / TDP, rotação; conditional and non-certification wording preserved. |
| zh | 动力输出轴, PTO 转速; conditions and non-interchangeability preserved. |
| hi | पावर टेक-ऑफ, घूर्णन गति; clarified rotational rather than travel speed. |
| ru | Вал отбора мощности / ВОМ, кВт, об/мин; nominal difference and limitations preserved. |
| ja | PTO, 回転速度; harmonized headings with polite explanatory prose. |

## Remaining acceptance
The draft remains `reviewed:false`, `notForPublication:true`; no new routes or original article publication state changed. The existing exact-source and numeric/unit validators and regression tests must execute successfully during TEST. This limited review does not cover the entirety of the other 24 article drafts, glossary coverage, or rendered localized pages. The technical content remains illustrative, not manufacturer certification.
