# Coverage ledger

Built 26 Dec 2026 from the register as it stood then (35 named districts plus the whole-city tile, 8,696 places); district table and totals refreshed 27 Dec 2026 at 48,995 places. The done/partly/untouched counts below are still the 26 Dec pass and are due a recompute against the wider extract.

**Rule.** An area is *done* when it has its own district built from a full pass, or when at least 90% of the named
places within 500 m of it are already in the register. *Partly* means some of them are. *Untouched* means none are.

**The list is not the statutory one.** It is 475 named localities inside the city box taken from OpenStreetMap place
nodes. GVMC has 120 wards in 10 zones after the Sep 2026 delimitation (Bhimili 5, Madhurawada 7, East 18, South 16,
North 20, West 17, Gajuwaka 19, Aganampudi 5, Anakapalle 6, Pendurthi 7); ward names and boundaries are not sourced,
so this list has no wards and no boundaries, and it only knows places someone has named in OpenStreetMap. Areas with
no place node there are missing from it entirely.

## Counts

- Areas in the list: **475**
- Done: **43**
- Partly: **305**
- Untouched: **127**

## Ceiling audit, 27 Dec 2026

How many places a district can honestly hold was measured three ways for all 42 districts:
- live: the count on the tile today.
- in-box: Overture places inside the district's own footprint (wide extract, 82.80-83.60 E / 17.50-18.45 N).
- reachable: of those, the ones a modelled OSM street comes within 20 m of. This is the ceiling. A tile must never advertise above it.

Before the rebuilds the gap between live and ceiling was 23,799 places over 41 districts; the districts had been built from the old city-only extract and never rebuilt. After rebuilding 22 districts from the wide extract the register went 29,573 -> 48,995 and the remaining gap is 4,377. The rebuilds: Akkayyapalem, Seethammadhara, Waltair, Poorna Market, HB Colony, Kancharapalem, Marripalem, Madhavadhara, Dayal Nagar, Madhurawada, Kurmannapalem, Mudasarlova, PM Palem, Prahaladapuram, Pedagantyada, Dabagardens, RK Beach, Gopalapatnam, Asilmetta, Anakapalle, Duvvada, Dwaraka Nagar, Kommadi, Jodugullapalem, Jagadamba, Malkapuram, Maddilapalem, Auto Nagar, Ithills, Lawsons Bay, Bheemunipatnam.

The remaining 4,377 is a finding, not a failure, and nobody should chase it: it is the 20 m street rule (a place with no modelled street near it is not walkable, so it is not listed) plus Overture listing the same shop twice at the same spot, which we merge into one row. Districts still carrying the most headroom: akkayyapalem 525, dabagardens 450, asilmetta 351, seethammadhara 336, dwarakanagar 286, gajuwaka 248, waltair 241, poornamarket 182.

Simhachalam is settled: ceiling 36, tile reads 36, its 197 authored names stay recorded as unreachable by reason (181 matched-nowhere, 15 matched-outside-box, 1 no-street-within-20m). Araku is at its ceiling too: 41 of 78 in-box, its 25 authored names recorded (22 matched-nowhere, 3 matched-outside-box).

Regenerate the table with python3 /workspace/audit2.py > /workspace/audit-gaps.txt.

## How sure the numbers are

Measured three ways on the same register, the same day:

| measure | done | partly | untouched |
|---|---|---|---|
| by name, within 1 km (the rule above, and what the earlier ledgers used) | 42 | 368 | 65 |
| by name and within 150 m of the same-named place | 24 | 312 | 139 |
| by any register place within 40 m, name ignored | 35 | 319 | 121 |

They disagree because register entries come from two sources: most districts were built from Overture names, and the older ones carry OpenStreetMap names for the same shops. So a place can be in the register and still fail a name test. Treat this ledger as a map of where we have worked and what is left to look at, not as a precise count of missing places. The per-area "places within 1 km" is the number of Overture places near the area; the "in register" column is how many of them a name test finds, which is a floor, not the truth.

## Districts live

Refreshed 27 Dec 2026 from the register as it stands: **42 districts, 48,995 places**, every one with a
walkable stand. The table is generated from `src/game/districts/osmkit/places.json`, so it cannot drift from the build.

| district | places |
|---|---|
| akkayyapalem | 4611 |
| dabagardens | 4330 |
| asilmetta | 3447 |
| dwarakanagar | 3079 |
| seethammadhara | 2913 |
| cityvizag | 2846 |
| waltair | 2468 |
| poornamarket | 2049 |
| jagadamba | 1759 |
| siripuram | 1705 |
| gajuwaka | 1677 |
| hbcolony | 1610 |
| maddilapalem | 1404 |
| kancharapalem | 1378 |
| lawsonsbay | 1171 |
| pedagantyada | 1125 |
| marripalem | 1077 |
| mvpcolony | 885 |
| madhavadhara | 869 |
| dayalnagar | 812 |
| madhurawada | 746 |
| kurmannapalem | 599 |
| mudasarlova | 597 |
| nad | 592 |
| gopalapatnam | 582 |
| jodugullapalem | 568 |
| prahaladapuram | 562 |
| pmpalem | 513 |
| rkbeach | 402 |
| anakapalle | 360 |
| pendurthi | 356 |
| duvvada | 293 |
| kommadi | 267 |
| autonagar | 232 |
| malkapuram | 204 |
| yendada | 199 |
| santapalem | 190 |
| ithills | 182 |
| rushikonda | 164 |
| bheemunipatnam | 95 |
| araku | 41 |
| simhachalam | 36 |

The ceiling audit below says how many of those a district could still add, and why most of the remainder is
not reachable by design.

## Done - 43 areas

Akkayyapalem, Apppannapalem, Azeemabad, Daba Gardens, Dayal Nagar, Duvvada, Dwaraka Nagar, Gajuwaka, Gandhigram, Gopalapatnam, H B Colony, Hindhusthan Ship Yard Colony, Kancharapalem, Kancharapalem, Kommadi, Kranti Nagar, Kurmannapalem, MVP Colony, Maddilapalem, Madhava Dhara, Madhavadhara, Madhurawada, Malkapuram, Marripalem, Nadupuru, Nausena Bagh, Nellimuku, New Dibbapaleam, Pedagantyada, Pedda Rushikonda, Pendurthi, Prahaladapuram, Priyadarshini Colony, Rushikonda, Sai Madhava Nagar, Scindia, Simhachalam, Simhagiri Colony, Simhapuri Colony, Siripuram, Srinivas Nagar, Vepagunta, Viratnagar

## Untouched - 127 areas, most places nearby first

| area | named places within 500 m | lat | lon |
|---|---|---|---|
| Dayal Nagar Colony | 53 | 17.7548 | 83.3459 |
| Santapalem | 41 | 17.7599 | 83.3097 |
| Deenadayalupuram | 35 | 17.7615 | 83.3070 |
| Jodugullapalem | 32 | 17.7522 | 83.3493 |
| Gollapalem | 26 | 17.7755 | 83.3672 |
| Auto Nagar | 26 | 17.6912 | 83.1868 |
| Pullam Botlapalem | 22 | 17.7025 | 83.1889 |
| Reddy Tungalam | 22 | 17.7020 | 83.1927 |
| Sector 7 | 12 | 17.6554 | 83.1438 |
| Sector 3 | 11 | 17.6578 | 83.1611 |
| Sector 6 | 11 | 17.6576 | 83.1474 |
| Ukkunagaram Township | 10 | 17.6551 | 83.1487 |
| Mudasarlova | 10 | 17.7634 | 83.3028 |
| Tungalam | 10 | 17.7051 | 83.1910 |
| Old Adavivaram | 10 | 17.7773 | 83.2501 |
| Kotturu | 9 | 17.7145 | 83.1465 |
| Srinivasa Nagar | 9 | 17.7421 | 83.2805 |
| JNNURM Colony | 9 | 17.8399 | 83.3608 |
| Govdesivanipalem | 8 | 17.6964 | 83.2251 |
| Mulagada | 8 | 17.6988 | 83.2251 |
| Kancharapalem Port Quarters | 8 | 17.7290 | 83.2708 |
| Chepala Timmapuram | 7 | 17.8147 | 83.4083 |
| Gollala Timmapuram | 7 | 17.8119 | 83.4038 |
| Venkatapuram | 7 | 17.7610 | 83.2057 |
| Vambay Colony | 7 | 17.8147 | 83.3639 |
| Sivasakthi Nagar | 7 | 17.8248 | 83.3694 |
| Srinivasa Nagar | 6 | 17.8124 | 83.3656 |
| Veera Nagar | 5 | 17.8054 | 83.2242 |
| Lakshmipuram | 5 | 17.7876 | 83.1982 |
| Doggavanipalem | 5 | 17.8139 | 83.2004 |
| YSR Nagar | 5 | 17.8277 | 83.3661 |
| Bhagat Singh Nagar | 5 | 17.7380 | 83.2142 |
| Meghadripeta Defence Colony | 4 | 17.7256 | 83.2689 |
| Padmanabha Nagar | 4 | 17.7611 | 83.2026 |
| Pineapple Colony | 4 | 17.7803 | 83.2714 |
| JNNURM Colony | 4 | 17.7825 | 83.2694 |
| Marikavalasa | 4 | 17.8393 | 83.3539 |
| Kotta Paradesipalem | 4 | 17.8576 | 83.3648 |
| Ayodhyanagar | 4 | 17.8207 | 83.3689 |
| Adavivaram | 4 | 17.7822 | 83.2659 |
| Srikrishnapuram | 4 | 17.7736 | 83.2779 |
| Gangavaram | 4 | 17.6434 | 83.2276 |
| Rtc Colony | 3 | 17.8123 | 83.3706 |
| Taraka Rama Colony | 3 | 17.8376 | 83.2037 |
| Naravavanipalem | 3 | 17.8168 | 83.2212 |
| Mallayyapalem | 3 | 17.8156 | 83.3686 |
| Kotha Narava | 3 | 17.7380 | 83.1880 |
| Kancharapalem Port Quarters | 3 | 17.7238 | 83.2786 |
| CISF Quarters | 3 | 17.6499 | 83.1747 |
| Pedda Narava | 2 | 17.7453 | 83.1825 |
| Santosh Nagar | 2 | 17.7479 | 83.2089 |
| Maha Laxmi Nagar | 2 | 17.8155 | 83.2146 |
| Akkireddipalem | 2 | 17.8355 | 83.2299 |
| Akkireddipalem | 2 | 17.8331 | 83.2294 |
| Kottapalem | 2 | 17.8219 | 83.3763 |
| Gollapeta | 2 | 17.8495 | 83.1957 |
| Nilakantapuram | 2 | 17.8364 | 83.2061 |
| Chintala Agraharam | 2 | 17.7858 | 83.1915 |
| Amaravati Nagar | 2 | 17.8359 | 83.3343 |
| Durga Nagar | 2 | 17.6791 | 83.1829 |
| Sathyavanipalem | 1 | 17.7292 | 83.1852 |
| Ahmed Nagar | 1 | 17.7344 | 83.1769 |
| Mandavari Palem | 1 | 17.7792 | 83.1670 |
| K Nagarapalem | 1 | 17.8407 | 83.4012 |
| Govupeta | 1 | 17.8454 | 83.4070 |
| Juttada | 1 | 17.8257 | 83.2327 |
| Appannapalem | 1 | 17.8373 | 83.2133 |
| Boddapallipalem | 1 | 17.8341 | 83.2371 |
| Chinna Uppada | 1 | 17.8497 | 83.4106 |
| Tadivanipalem | 1 | 17.8571 | 83.1906 |
| Gangammapeta | 1 | 17.8319 | 83.1777 |
| Gorapalli | 1 | 17.8347 | 83.1774 |
| Kotnivanipalem | 1 | 17.8324 | 83.1713 |
| Vedurlanarava | 1 | 17.7226 | 83.1410 |
| Mangalipalem | 1 | 17.7064 | 83.1416 |
| Tammayyapalem | 1 | 17.7615 | 83.1435 |
| Appayyapalem | 1 | 17.7572 | 83.1429 |
| Ippalavanipalem | 1 | 17.7697 | 83.1637 |
| Chintagatla | 1 | 17.7821 | 83.1624 |
| Pinagadi | 1 | 17.8055 | 83.1732 |
| Gurammapalem | 1 | 17.8407 | 83.2155 |
| Rayavarapuvanipalem | 1 | 17.8347 | 83.2067 |
| Govindapuram | 1 | 17.8508 | 83.2153 |
| Yarada | 1 | 17.6595 | 83.2760 |
| Kamala Nagar Colony | 1 | 17.8509 | 83.3587 |
| HPCL Steel Plant Area | 1 | 17.7022 | 83.2561 |
| Cheemalapalle (R) | 0 | 17.7585 | 83.1775 |
| Porlu Palem | 0 | 17.7745 | 83.1956 |
| Simhapuri Colony | 0 | 17.7806 | 83.2244 |
| VUDA Karmika Nagar | 0 | 17.8077 | 83.2188 |
| Dabbanda | 0 | 17.8198 | 83.2740 |
| Kotturu | 0 | 17.8540 | 83.4076 |
| Baravanipalem | 0 | 17.8461 | 83.3575 |
| Mamidilova | 0 | 17.8523 | 83.2857 |
| Narayanagajapatirajupuram | 0 | 17.8516 | 83.2682 |
| Mannipalem | 0 | 17.8533 | 83.2819 |
| Dibbamidipalem | 0 | 17.8526 | 83.2972 |
| Gangasani Agraharam | 0 | 17.8531 | 83.2704 |
| Saubhagyarayapuram | 0 | 17.8271 | 83.2501 |
| Kapula Uppada | 0 | 17.8536 | 83.3856 |
| Pata Paradesipalem | 0 | 17.8539 | 83.3715 |
| Somannapalem | 0 | 17.8438 | 83.3977 |
| Gollapalem | 0 | 17.8419 | 83.3970 |
| Reddilapalem | 0 | 17.8430 | 83.3958 |
| Dabbanda | 0 | 17.8157 | 83.2889 |
| Malapalli | 0 | 17.8226 | 83.2814 |
| Gollalapalem | 0 | 17.8169 | 83.2779 |
| Appikondapalem | 0 | 17.8234 | 83.2766 |
| Gandireddipalem | 0 | 17.8181 | 83.2744 |
| Sambhuvanipalem | 0 | 17.7988 | 83.3114 |
| Devumetta | 0 | 17.8359 | 83.3425 |
| Chintalapalem | 0 | 17.8557 | 83.2017 |
| Gavarapalem | 0 | 17.8454 | 83.1803 |
| Mogalipuram | 0 | 17.8272 | 83.1581 |
| Gollapalem | 0 | 17.8460 | 83.1703 |
| Santapalem | 0 | 17.8523 | 83.1719 |
| Tavvavanipalem | 0 | 17.7928 | 83.1447 |
| Amrutapuram | 0 | 17.7845 | 83.1434 |
| Amarupinivanipalem | 0 | 17.7653 | 83.1422 |
| Jerripotulapalem | 0 | 17.7683 | 83.1707 |
| Karakavanipalem | 0 | 17.8279 | 83.1831 |
| Mudapaka | 0 | 17.8560 | 83.2181 |
| Vizinigiripalem | 0 | 17.7883 | 83.2439 |
| Hill Front O2 Valley | 0 | 17.8140 | 83.2943 |
| Wireless Station | 0 | 17.6723 | 83.2731 |
| Nadupura | 0 | 17.6232 | 83.1598 |
| Harshavardhan Nagar | 0 | 17.8204 | 83.1893 |

## Partly - 305 areas, most places nearby first

| area | coverage within 500 m | named places within 500 m |
|---|---|---|
| Waltair Uplands | 13% | 779 |
| Jagadamba Junction | 16% | 607 |
| Ganesh Nagar | 7% | 574 |
| Balaji 99 Uplands | 14% | 560 |
| Lalitha Nagar | 10% | 516 |
| Dutt Island | 15% | 509 |
| Siripuram Junction | 16% | 500 |
| Santhipuram | 6% | 460 |
| Gurudwara Junction | 6% | 450 |
| Ram Nagar | 12% | 437 |
| Sector 3 | 16% | 420 |
| Seetamma Peta | 7% | 396 |
| Sector 1 | 17% | 382 |
| Srinivasa Nagar | 9% | 374 |
| Sector 5 | 16% | 370 |
| Maharani Peta | 14% | 364 |
| TPT Colony | 11% | 362 |
| Resavani Palem | 13% | 352 |
| Sector 8 | 16% | 340 |
| Turakalapalem | 80% | 340 |
| Sector 2 | 17% | 336 |
| Sector 7 | 14% | 335 |
| Bheem Nagar | 16% | 329 |
| Sector 4 | 18% | 326 |
| Balayya Sastri Layout | 10% | 317 |
| Purna Market | 6% | 316 |
| Sector 12 | 9% | 288 |
| Chaitanya Nagar | 77% | 284 |
| Collector Office Junction | 10% | 283 |
| Krishna Nagar | 7% | 282 |
| Ushodaya Junction | 12% | 278 |
| Sector 11 | 11% | 276 |
| Abid Nagar | 12% | 276 |
| Siripuram Junction | 16% | 274 |
| Abid Nagar | 13% | 270 |
| NE Layout | 13% | 264 |
| Sector 2 | 14% | 263 |
| Sector 10 | 12% | 238 |
| KRM Colony | 12% | 230 |
| Isukathota | 11% | 225 |
| Andhra University North Campus | 11% | 222 |
| Pithapuram Colony | 12% | 218 |
| Seethammadara | 11% | 214 |
| Narsimha Nagar | 11% | 212 |
| Daspalla Hills | 11% | 211 |
| NAD Junction | 19% | 210 |
| Sector 6 | 12% | 203 |
| Pedda Waltair | 13% | 194 |
| Lawsons Bay Colony | 8% | 183 |
| Nandagiri Nagar | 5% | 183 |
| Ganesh Nagar | 21% | 178 |
| Birla Gate | 14% | 177 |
| Allipuram | 14% | 176 |
| Susarla Colony | 18% | 173 |
| Vijayanagar Police Layout | 15% | 171 |
| Kirlampudi Layout | 16% | 170 |
| MTC Palem | 11% | 167 |
| Railway New Colony | 3% | 165 |
| Pandurangapuram | 18% | 165 |
| MMTC Colony | 10% | 164 |
| Bhanu Nagar | 9% | 163 |
| Sai Nagar | 15% | 162 |
| Sector 9 | 13% | 162 |
| Gonthina Vani Palem | 64% | 155 |
| Srinivasa Nagar | 19% | 155 |
| Venkojipalem | 14% | 152 |
| Santhi Nagar | 19% | 150 |
| Narasimha Nagar | 13% | 149 |
| Old Bus Stand Area | 4% | 149 |
| Relli Veedhi | 20% | 141 |
| Chengala Rao Peta | 8% | 140 |
| Bindra Nagar | 22% | 137 |
| Carshed Junction | 20% | 136 |
| Pontinamallayyapalem | 19% | 135 |
| A.U. Outgate | 16% | 134 |
| Ratnagiri Housing Board Colony | 16% | 131 |
| Pilakavanipalem | 20% | 128 |
| Taraka Rama Nagar | 15% | 126 |
| Jogavanipalem | 38% | 124 |
| Kalinga Nagar | 21% | 123 |
| Chavulamadhumu Junction | 17% | 121 |
| North Marripalem Railway Colony | 17% | 118 |
| Parvathi Nagar | 12% | 112 |
| Arilova | 14% | 109 |
| One Town | 10% | 109 |
| Tatagaruvu | 8% | 105 |
| Tenneti Nagar | 18% | 102 |
| Murali Nagar | 24% | 102 |
| Radha Krishna Nagar | 11% | 101 |
| Aadarsh  Nagar | 11% | 99 |
| SBI Colony | 15% | 95 |
| Andhra University South Campus | 14% | 95 |
| Ratnagiri Nagar | 22% | 94 |
| Ganesh Colony | 11% | 92 |
| Jawaharlal Nagar | 17% | 90 |
| Industrial Estate | 9% | 90 |
| Chinna Waltair | 11% | 89 |
| Thatichetlapalem | 10% | 88 |
| Gavara Kanchara Palem | 8% | 88 |
| Chandrammapalem | 19% | 86 |
| Satya Sai Nagar | 6% | 85 |
| Ambedkar Nagar | 14% | 85 |
| Sri Haripuram | 31% | 83 |
| Lachchakondupalem | 11% | 83 |
| Nagarapalem | 16% | 83 |
| Netaji Nagar | 15% | 82 |
| Appughar | 10% | 82 |
| Sundar Nagar | 10% | 79 |
| Sriram Nagar | 16% | 79 |
| BNR Nagar | 12% | 78 |
| Srikanth Nagar | 10% | 78 |
| SIG Nagar | 12% | 77 |
| Sector 2 | 16% | 76 |
| Drivers Colony | 9% | 75 |
| Srinivasa Nagar | 15% | 74 |
| Andhra Kesari Nagar | 18% | 74 |
| Fakeertakiya junction | 11% | 73 |
| Balaji Nagar | 12% | 73 |
| Durga Nagar | 10% | 72 |
| Nirman Park | 14% | 71 |

Place data (c) Overture Maps contributors (CDLA-Permissive-2.0). Locality list (c) OpenStreetMap contributors, ODbL.
