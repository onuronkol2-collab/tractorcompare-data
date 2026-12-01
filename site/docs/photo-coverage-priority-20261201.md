# Photo coverage and source follow-up — 2026-12-01 (DEVAM)

Evidence base: main `cd68516c86493a87e69e791c5a9473b06c7e8238`. Public published model identities selected read-only from Supabase (495 distinct IDs). Static source extraction: 192 unique file IDs in tractor-photos.ts, historical-licensed-photos.ts, completion-photo-batch-20261130.ts, including all explicit family UUID/model scopes. Applied the existing brand/model normalization and UUID rules. No tests, network byte acquisition, live HTTP, index coverage, rights approval or production publication in this candidate.

Registry-matched model records: **250 / 495 (50.5%)**; missing **245**. A registry match can be a clearly disclosed representative photo and is not an exact configuration or working live image proof.

| Brand | Missing |
|---|---:|
| Sonalika | 30 |
| Mahindra | 25 |
| McCormick | 25 |
| Swaraj | 19 |
| Antonio Carraro | 14 |
| VST | 12 |
| Iseki | 10 |
| Kioti | 10 |
| Agrale | 9 |
| Bobcat | 8 |
| Zetor | 8 |
| Deutz-Fahr | 7 |
| Erkunt | 7 |
| SAME | 7 |
| Yanmar | 7 |
| TYM | 6 |
| LS Tractor | 5 |
| Belarus | 4 |
| Landini | 4 |
| Solis | 4 |
| YTO | 4 |
| Başak Traktör | 3 |
| Lamborghini Trattori | 3 |
| Versatile | 3 |
| ArmaTrac | 2 |
| Eicher | 2 |
| Farmtrac | 2 |
| Steyr | 2 |
| TAFE | 1 |
| Tümosan | 1 |
| Valtra | 1 |

## Stale research queue reconciliation (no writes)
Eight currently published rows remain in identity_review/license_review: Belarus 1221.3, 132N, 152; MF 4708 Standard; Sonalika DI 30 Baagban; Steyr 6200 IMPULS; Valtra Q225; Zetor FORTERRA 140 HD. Seven source filenames already have a matching registry entry; the eighth Steyr queue file DSC08459 differs from the registered DSC03498, but the model is covered. Do not re-acquire the same file or mark candidate rights approved from registry coverage alone. Sonalika existing photo is explicitly representative of the 4WD RX configuration, not evidence of the 2WD record. Keep all original rights and identity gates. Recheck current build and live image bytes before queue closure.

## Specific source leads and holds
- [Mahindra Arjun 605 DI tractor with trailer](https://commons.wikimedia.org/wiki/File:Mahindra_Arjun_605_DI_tractor_with_trailer.JPG): uploader SnapMeUp, own work, CC BY-SA 4.0, 2946x2034, 2015. Lead only. Three currently missing India model records: ARJUN 605 DI i bee5e88f-d217-49a4-b484-4e34b9b60ff9; ARJUN 605 DI MS 739db984-4cba-4173-bf8c-b022fc2a8f80; ARJUN 605 DI MS V1 163dbb9b-676d-4b0d-b1f7-17a30bb16c1f. Exact visual subtype not confirmed. Do not use for V1: [manufacturer release 15 Oct 2024](https://www.mahindratractor.com/news/press-releases/mahindra-launches-mahindra-arjun-605-di-4wd-a-new-higher-hp-tractor-in-north-india) identifies the new V1 as the Arjun brand's first 4WD. A 2015 photograph cannot prove that new configuration. For older i/MS only investigate if manufacturer family/appearance and exact credit/original bytes qualify and clear representative caption is appropriate. Current [manufacturer Arjun range](https://www.mahindratractor.com/tractors/arjun-tractors) separates i, MS and MS V1. No target approved.
- [Mahindra 605 category](https://commons.wikimedia.org/wiki/Category:Mahindra_605): three 2017 Bangladesh files are alternate research leads; India variant/market identity and original license must be checked independently. No automatic assignment.
- [Swaraj 735 FE](https://commons.wikimedia.org/wiki/File:Swaraj_735_FE.jpg): reject for current six-license policy; source CC BY 2.0 and watermark notice. Do not remove watermark or infer 735 XT equivalence.
- [Swaraj 855 FE PNG](https://commons.wikimedia.org/wiki/File:Swaraj-855-FE1669626848.png): third-party commercial website attribution without proven authority to relicense, low resolution and no exact variant proof. Hold; do not add.
- [Sonalika DI category](https://commons.wikimedia.org/wiki/Category:Sonalika_DI_tractors): DI-47 RX leads found, but no published record containing 47 was returned by current catalogue query; original File-page retrieval failed. Not a fit for another model, no approval. Landini exact-model and McCormick exact-model searches produced no adequately verified new match in this turn.

## Catalogue technical correction lead
The Mahindra release linked above explicitly names ARJUN 605 DI MS V1 and describes 4WD and 16F/4R. Current India UUID 163dbb9b-676d-4b0d-b1f7-17a30bb16c1f variant says drive type not stated in maker specification. Reconcile current model's attached source rows and market/year applicability in #192 before changing public drivetrain or variant. Do not promote an old Arjun photo to this variant. No SQL mutation.

## Photo URL guard
The CDN validator compared only protocol and hostname and would admit alternate HTTPS ports. Require normalized exact HTTPS origin; preserve existing thumbnail step, credentials, fragment, query and registry allowlist guards. Added regressions for alternate port (original and thumbnail), suffix lookalike, credentials and fragment, with explicit default HTTPS port remaining valid. Existing full catalogue assertions retained. Tests prepared, not run. This is prevention, not evidence of an exploited issue.

All changes remain preparation only. No production, new workflow, source promotion, provider paid call, public rights change or database write.
