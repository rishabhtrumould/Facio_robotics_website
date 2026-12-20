"""Score the Physical AI Marketplace applications for robot fit.

Adds, per application:
  - loaded hourly cost (BLS wage x BLS ECEC loaded-cost factor)
  - sites and task FTE per site (Census County Business Patterns 2022, or a stated estimate)
  - site stability (fixed / semi-fixed / moving) and hours a year the work exists at a site
  - repeatability score from O*NET 31.0 Work Context for the closest occupation
  - robot utilization, labor one robot can cover a year, and the maximum monthly robot price
    the application supports at a stated customer-savings target
  - a 0-100 Robot Fit Score

Usage:
  python3 -I scripts/score_marketplace.py ONET_WORK_CONTEXT.csv ONET_OCCUPATION_DATA.csv CBP22US.txt
It rewrites src/data/marketplace.json in place.
"""

import csv
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "marketplace.json"

# ---------------------------------------------------------------- model assumptions
MODEL = {
    "paidHoursPerFte": 2080,  # loaded cost is per paid hour
    "robotAvailability": 0.85,  # share of site hours the robot is working (charging, maintenance)
    "robotSpeed": 0.75,  # robot output per hour vs a person
    "coverage": {"Y": 0.9, "P": 0.5, "N": 0.1},  # share of the task's hours a robot can take on
    "siteFactor": {"fixed": 1.0, "semi": 0.8, "moving": 0.5},  # lost time moving between or re-mapping sites
    "customerSavings": 0.30,  # the customer keeps 30% of the labor a robot covers
    "priceFloor": 500,  # $/month mapped to 0 in the economics score
    "priceCap": 15000,  # $/month mapped to 100
    "fitWeights": {"economics": 0.65, "repeatability": 0.35},
}

HOURS = {
    "24x7": (8760, "Around the clock, every day"),
    "24x6": (6500, "Around the clock, most days"),
    "2shift": (4960, "Two shifts, six days"),
    "extended": (5800, "Long opening hours, every day"),
    "1shift7": (2900, "One shift, every day"),
    "1shift": (2080, "One shift, weekdays"),
    "seasonal": (1200, "Seasonal"),
    "events": (1000, "Event days only"),
    "incident": (500, "Incidents only"),
}

# ---------------------------------------------------------------- industries
# naics: Census CBP codes whose establishments with 20+ employees count as sites.
# sites: stated site count (estimate) where CBP does not cover the industry (farms, public sector, homes).
IND = {
    "Infrastructure, solar and heavy civil": dict(naics=["237///"], site="moving", hours="1shift"),
    "In-home care and aging in place": dict(sites=None, site="fixed", hours="1shift7", note="Client homes"),
    "Warehousing and e-commerce": dict(naics=["4931//"], site="fixed", hours="24x6"),
    "Fabrication, welding and shipbuilding": dict(naics=["332///", "3366//"], site="fixed", hours="2shift"),
    "Retail, grocery and convenience": dict(naics=["445///", "452///"], site="fixed", hours="extended"),
    "Janitorial and cleaning": dict(naics=["------"], site="fixed", hours="1shift7", note="Any workplace with 20+ staff"),
    "Restaurants and quick service": dict(naics=["7225//"], site="fixed", hours="extended"),
    "Household chores": dict(sites=None, site="fixed", hours="1shift", note="Private homes"),
    "Hotels and hospitality": dict(naics=["7211//"], site="fixed", hours="1shift7"),
    "Meat, poultry and seafood processing": dict(naics=["3116//", "3117//"], site="fixed", hours="2shift"),
    "Interior construction": dict(naics=["236///", "238///"], site="moving", hours="1shift"),
    "Auto service, dealerships and fueling": dict(naics=["8111//", "4411//", "447///"], site="fixed", hours="1shift7"),
    "Food, beverage and CPG": dict(naics=["311///", "312///"], minus=["3116//", "3117//"], site="fixed", hours="24x6"),
    "Elder care and nursing homes": dict(naics=["6231//", "6233//"], site="fixed", hours="24x7"),
    "Machine shops and metal parts": dict(naics=["3327//", "3328//"], site="fixed", hours="2shift"),
    "Energy and utilities": dict(naics=["2211//"], site="semi", hours="24x7"),
    "Commercial kitchens and catering": dict(naics=["7223//"], site="fixed", hours="extended"),
    "Defense and public safety": dict(sites=500, siteSrc="~500 bases, depots and bomb-squad units (estimate)", site="semi", hours="2shift"),
    "Retail and central-fill pharmacy": dict(naics=["44611/"], site="fixed", hours="extended"),
    "Parcel and postal": dict(naics=["492///"], site="fixed", hours="24x6"),
    "Plastics, rubber and molding": dict(naics=["326///"], site="fixed", hours="24x6"),
    "Specialty crop harvesting": dict(sites=None, site="semi", hours="seasonal", note="Farms with hired crews"),
    "Automotive and vehicle assembly": dict(naics=["3361//", "3362//", "3363//"], site="fixed", hours="24x6"),
    "Clinical and research labs": dict(naics=["6215//", "5417//"], site="fixed", hours="2shift"),
    "Dairy, livestock and poultry": dict(sites=None, site="fixed", hours="24x7", note="Farms"),
    "Laundries and textile services": dict(naics=["8123//"], site="fixed", hours="2shift"),
    "Offices, campuses and facilities": dict(naics=["------"], site="fixed", hours="1shift", note="Any workplace with 20+ staff"),
    "Trucking yards and fleets": dict(naics=["484///"], site="fixed", hours="24x6"),
    "Airports and aviation ground handling": dict(naics=["4881//"], site="fixed", hours="24x6"),
    "Hospitals": dict(naics=["622///"], site="fixed", hours="24x7"),
    "Electronics assembly": dict(naics=["334///"], site="fixed", hours="2shift"),
    "Mining and quarrying": dict(naics=["212///"], site="semi", hours="24x6"),
    "Education, libraries and museums": dict(sites=31000, siteSrc="~17,000 public library outlets plus ~14,000 large schools and colleges (estimate)", site="fixed", hours="1shift"),
    "Data centers": dict(naics=["5182//"], site="fixed", hours="24x7"),
    "Firefighting and disaster response": dict(sites=27000, siteSrc="~27,000 US fire departments (NFPA)", site="moving", hours="incident"),
    "Water and wastewater": dict(sites=20000, siteSrc="~16,000 wastewater plants (EPA) plus ~4,000 large drinking-water plants (estimate)", site="fixed", hours="24x7"),
    "Oil, gas and petrochemical": dict(naics=["324///", "211///", "2131//"], site="semi", hours="24x7"),
    "Waste, recycling and hazardous handling": dict(naics=["562///"], site="fixed", hours="2shift"),
    "Greenhouses, nurseries and vertical farms": dict(sites=12000, siteSrc="~12,000 greenhouse and nursery operations with hired labor (estimate)", site="fixed", hours="1shift7"),
    "Pharma and medical device manufacturing": dict(naics=["3254//", "3391//"], site="fixed", hours="24x6"),
    "Cold chain and freezers": dict(naics=["49312/"], site="fixed", hours="24x7"),
    "Aerospace and defense manufacturing": dict(naics=["3364//"], site="fixed", hours="2shift"),
    "Venues, stadiums and events": dict(naics=["7113//", "7111//"], site="fixed", hours="events"),
    "Telecom and network sites": dict(sites=20000, siteSrc="~20,000 telephone central offices (estimate)", site="semi", hours="24x7"),
    "Rail, transit and fleet maintenance": dict(naics=["485///"], site="fixed", hours="2shift"),
    "Metals, foundry and steel": dict(naics=["331///"], site="fixed", hours="24x7"),
    "Paper, packaging and printing": dict(naics=["322///", "323///"], site="fixed", hours="24x6"),
    "Furniture, wood and building products": dict(naics=["321///", "337///"], site="fixed", hours="2shift"),
    "Glass, ceramics and building materials": dict(naics=["327///"], site="fixed", hours="24x7"),
    "Chemicals, coatings and materials": dict(naics=["325///"], minus=["3254//"], site="fixed", hours="24x7"),
    "Cash and secure logistics": dict(sites=1500, siteSrc="~1,500 cash vaults and processing centers (estimate)", site="fixed", hours="2shift"),
    "Semiconductor and cleanroom": dict(naics=["3344//"], site="fixed", hours="24x7"),
    "Ports and maritime": dict(naics=["4883//"], site="semi", hours="24x6"),
    "Textiles, apparel and footwear": dict(naics=["313///", "314///", "315///", "316///"], site="fixed", hours="2shift"),
    "Veterinary and lab animal care": dict(naics=["54194/"], site="fixed", hours="1shift7"),
    "Nuclear and radiological": dict(sites=100, siteSrc="~55 nuclear plants plus DOE and decommissioning sites (estimate)", site="fixed", hours="24x7"),
    "Forestry": dict(sites=5000, siteSrc="~5,000 forestry and reforestation contractors (estimate)", site="moving", hours="seasonal"),
    "3D printing and additive farms": dict(sites=2000, siteSrc="~2,000 print farms and service bureaus (estimate)", site="fixed", hours="24x7"),
}

# ---------------------------------------------------------------- applications
# (closest O*NET occupation, optional overrides)
# overrides: sites (count), fte (task FTE per site), site (stability), hours (profile)
APP = {
    "infrastructure-solar-and-heavy-civil-excavation-loading-grading-trenching": ("47-2073.00", {}),
    "infrastructure-solar-and-heavy-civil-solar-panel-installation": ("47-2231.00", {}),
    "infrastructure-solar-and-heavy-civil-site-and-quarry-haul-trucks": ("53-3032.00", {}),
    "infrastructure-solar-and-heavy-civil-outdoor-site-haul-small-loads": ("47-2061.00", {}),
    "infrastructure-solar-and-heavy-civil-rebar-tying": ("47-2171.00", {}),
    "infrastructure-solar-and-heavy-civil-pile-and-post-work": ("47-2072.00", {}),
    "in-home-care-and-aging-in-place-fetch-and-carry-for-older-adults": ("31-1122.00", dict(fte=0.1, sites=8_600_000)),
    "in-home-care-and-aging-in-place-medication-and-meal-help": ("31-1122.00", dict(fte=0.05, sites=8_600_000)),
    "warehousing-and-e-commerce-each-picking": ("53-7065.00", {}),
    "warehousing-and-e-commerce-truck-and-container-unloading": ("53-7062.00", {}),
    "warehousing-and-e-commerce-mixed-palletizing": ("53-7062.00", {}),
    "warehousing-and-e-commerce-tote-decanting": ("53-7062.00", {}),
    "warehousing-and-e-commerce-returns-processing": ("53-7065.00", {}),
    "warehousing-and-e-commerce-cycle-counts-and-rack-inspection": ("43-5111.00", {}),
    "fabrication-welding-and-shipbuilding-production-and-structural-welding": ("51-4121.00", {}),
    "fabrication-welding-and-shipbuilding-grinding-and-surface-prep": ("51-9022.00", {}),
    "fabrication-welding-and-shipbuilding-material-and-tool-delivery": ("53-7062.00", {}),
    "fabrication-welding-and-shipbuilding-blasting-and-painting": ("51-9124.00", {}),
    "retail-grocery-and-convenience-overnight-shelf-replenishment": ("53-7065.00", {}),
    "retail-grocery-and-convenience-online-order-picking": ("53-7065.00", {}),
    "retail-grocery-and-convenience-cooler-restocking": ("53-7065.00", {}),
    "retail-grocery-and-convenience-back-room-receiving": ("53-7065.00", {}),
    "retail-grocery-and-convenience-shelf-audits": ("53-7065.00", {}),
    "janitorial-and-cleaning-floor-scrubbing": ("37-2011.00", {}),
    "janitorial-and-cleaning-restroom-cleaning": ("37-2011.00", {}),
    "janitorial-and-cleaning-trash-and-debris-pickup": ("37-2011.00", {}),
    "restaurants-and-quick-service-bussing-and-table-reset": ("35-9011.00", {}),
    "restaurants-and-quick-service-dish-return-and-washing": ("35-9021.00", {}),
    "restaurants-and-quick-service-fry-and-grill-stations": ("35-2011.00", {}),
    "restaurants-and-quick-service-walk-in-fetching-and-temp-checks": ("35-2021.00", {}),
    "household-chores-paid-house-cleaning": ("37-2012.00", dict(fte=0.04, sites=10_000_000)),
    "hotels-and-hospitality-room-reset-and-inspection": ("37-2012.00", {}),
    "hotels-and-hospitality-linen-and-amenity-runs": ("37-2012.00", {}),
    "hotels-and-hospitality-luggage-handling": ("39-6011.00", {}),
    "meat-poultry-and-seafood-processing-cutting-and-deboning": ("51-3022.00", {}),
    "meat-poultry-and-seafood-processing-packing-and-tray-loading": ("51-9111.00", {}),
    "meat-poultry-and-seafood-processing-product-qa-inspection": ("51-9061.00", {}),
    "meat-poultry-and-seafood-processing-fish-handling": ("51-3022.00", {}),
    "interior-construction-interior-material-distribution": ("47-2061.00", {}),
    "interior-construction-trash-out-and-debris-removal": ("47-2061.00", {}),
    "interior-construction-interior-and-exterior-painting": ("47-2141.00", {}),
    "interior-construction-bricklaying-and-block": ("47-2021.00", {}),
    "interior-construction-drywall-finishing": ("47-2082.00", {}),
    "interior-construction-progress-capture-and-qa": ("47-4011.00", {}),
    "interior-construction-hoist-and-elevator-loading": ("53-7041.00", {}),
    "interior-construction-overhead-drilling-and-anchors": ("47-3013.00", {}),
    "interior-construction-scaffold-material-lifting": ("47-2061.00", {}),
    "interior-construction-facade-brackets-and-curtain-wall-prep": ("47-2121.00", {}),
    "interior-construction-layout-marking": ("47-2061.00", {}),
    "interior-construction-elevator-shaft-anchors": ("47-4021.00", {}),
    "auto-service-dealerships-and-fueling-vehicle-prep-and-detailing": ("53-7061.00", {}),
    "auto-service-dealerships-and-fueling-car-wash-prep": ("53-7061.00", {}),
    "auto-service-dealerships-and-fueling-tire-changing": ("49-3093.00", {}),
    "auto-service-dealerships-and-fueling-oil-and-fluid-service": ("53-6031.00", {}),
    "auto-service-dealerships-and-fueling-multi-point-vehicle-inspection": ("49-3023.00", {}),
    "auto-service-dealerships-and-fueling-ev-charging-plug-in": ("53-6031.00", {}),
    "food-beverage-and-cpg-end-of-line-case-packing": ("51-9111.00", {}),
    "food-beverage-and-cpg-sanitation-prep": ("51-9192.00", {}),
    "food-beverage-and-cpg-oven-proofer-and-freezer-loading": ("51-3093.00", {}),
    "food-beverage-and-cpg-ingredient-kitting": ("51-3092.00", {}),
    "food-beverage-and-cpg-roll-and-label-changes": ("51-9111.00", {}),
    "food-beverage-and-cpg-qa-sampling-and-line-checks": ("51-9061.00", {}),
    "elder-care-and-nursing-homes-repositioning-and-transfers": ("31-1131.00", {}),
    "elder-care-and-nursing-homes-fetch-and-carry-for-residents": ("31-1131.00", {}),
    "elder-care-and-nursing-homes-night-rounds-and-fall-checks": ("31-1131.00", {}),
    "elder-care-and-nursing-homes-laundry-supply-and-meal-runs": ("37-2012.00", {}),
    "machine-shops-and-metal-parts-cnc-mill-and-lathe-tending": ("51-9161.00", {}),
    "machine-shops-and-metal-parts-dimensional-and-visual-inspection": ("51-9061.00", {}),
    "machine-shops-and-metal-parts-machinist-load-and-unload-time": ("51-4041.00", {}),
    "machine-shops-and-metal-parts-laser-and-punch-sheet-unload": ("51-4031.00", {}),
    "machine-shops-and-metal-parts-grinder-edm-and-saw-tending": ("51-4033.00", {}),
    "machine-shops-and-metal-parts-press-brake-feeding": ("51-4031.00", {}),
    "machine-shops-and-metal-parts-deburr-wash-air-blow": ("51-9022.00", {}),
    "machine-shops-and-metal-parts-tool-crib-and-chip-runs": ("53-7062.00", {}),
    "energy-and-utilities-industrial-asset-inspection-and-ndt": ("51-9061.00", {}),
    "energy-and-utilities-operator-rounds": ("51-8013.00", {}),
    "energy-and-utilities-substation-and-battery-room-checks": ("49-2095.00", {}),
    "energy-and-utilities-switchgear-racking": ("49-2095.00", {}),
    "energy-and-utilities-valve-operation": ("51-8013.00", {}),
    "commercial-kitchens-and-catering-meal-and-tray-assembly": ("35-2012.00", {}),
    "commercial-kitchens-and-catering-pot-and-pan-washing": ("35-9021.00", {}),
    "commercial-kitchens-and-catering-cart-loading": ("35-2021.00", {}),
    "defense-and-public-safety-military-logistics": ("43-5071.00", {}),
    "defense-and-public-safety-explosive-ordnance-disposal": ("47-5032.00", dict(site="moving", hours="incident")),
    "defense-and-public-safety-cbrn-and-hazmat-sampling": ("47-4041.00", dict(site="moving", hours="incident")),
    "retail-and-central-fill-pharmacy-tote-and-order-handling": ("29-2052.00", {}),
    "retail-and-central-fill-pharmacy-shelf-restocking-and-expiry-checks": ("29-2052.00", {}),
    "parcel-and-postal-sorter-induction": ("53-7062.00", {}),
    "parcel-and-postal-mail-tray-handling": ("43-5053.00", dict(sites=300)),
    "parcel-and-postal-cage-and-cart-loading": ("53-7062.00", {}),
    "parcel-and-postal-irregular-parcel-handling": ("53-7062.00", {}),
    "plastics-rubber-and-molding-part-removal-inspection-and-packing": ("51-4072.00", {}),
    "plastics-rubber-and-molding-extrusion-and-rubber-line-handling": ("51-4021.00", {}),
    "plastics-rubber-and-molding-degating-and-trimming": ("51-4072.00", {}),
    "plastics-rubber-and-molding-insert-loading": ("51-4072.00", {}),
    "plastics-rubber-and-molding-resin-and-colorant-top-up": ("53-7062.00", {}),
    "plastics-rubber-and-molding-regrind-and-scrap": ("53-7062.00", {}),
    "specialty-crop-harvesting-tree-fruit-harvesting": ("45-2092.00", dict(sites=15000)),
    "specialty-crop-harvesting-pruning-and-thinning": ("45-2092.00", dict(sites=20000)),
    "specialty-crop-harvesting-weeding-and-thinning-row-crops": ("45-2092.00", dict(sites=25000)),
    "specialty-crop-harvesting-berry-harvesting": ("45-2092.00", dict(sites=8000)),
    "specialty-crop-harvesting-greenhouse-vegetables": ("45-2092.00", dict(sites=3000, site="fixed", hours="1shift7")),
    "specialty-crop-harvesting-crop-scouting": ("45-2011.00", dict(sites=20000, site="moving")),
    "automotive-and-vehicle-assembly-line-side-kitting-and-sequencing": ("53-7062.00", {}),
    "automotive-and-vehicle-assembly-feeding-fixed-robots": ("51-2092.00", {}),
    "automotive-and-vehicle-assembly-quality-inspection": ("51-9061.00", {}),
    "automotive-and-vehicle-assembly-powertrain-tending": ("51-4081.00", {}),
    "automotive-and-vehicle-assembly-battery-module-handling": ("51-2092.00", {}),
    "clinical-and-research-labs-instrument-tending": ("29-2012.00", {}),
    "clinical-and-research-labs-sample-receiving-and-sorting": ("29-2012.00", {}),
    "clinical-and-research-labs-glassware-washing": ("51-9192.00", {}),
    "clinical-and-research-labs-consumables-restock": ("53-7065.00", {}),
    "clinical-and-research-labs-freezer-retrieval": ("19-4021.00", {}),
    "dairy-livestock-and-poultry-milking": ("45-2093.00", dict(sites=26000)),
    "dairy-livestock-and-poultry-barn-chores-and-animal-checks": ("45-2093.00", dict(sites=50000)),
    "dairy-livestock-and-poultry-egg-collection-and-handling": ("45-2093.00", dict(sites=1000)),
    "laundries-and-textile-services-washer-and-dryer-loading": ("51-6011.00", {}),
    "laundries-and-textile-services-folding-and-inspection": ("51-6011.00", {}),
    "laundries-and-textile-services-soiled-sorting": ("51-6011.00", {}),
    "offices-campuses-and-facilities-building-inspection-rounds": ("49-9071.00", {}),
    "offices-campuses-and-facilities-mailroom-sorting-and-delivery": ("43-9051.00", {}),
    "offices-campuses-and-facilities-room-resets": ("37-2011.00", {}),
    "offices-campuses-and-facilities-supply-and-pantry-restock": ("53-7065.00", {}),
    "trucking-yards-and-fleets-trailer-hookup": ("53-3032.00", {}),
    "trucking-yards-and-fleets-trailer-seals-and-pre-trip-checks": ("53-3032.00", {}),
    "trucking-yards-and-fleets-fueling-and-charging": ("53-6031.00", {}),
    "airports-and-aviation-ground-handling-baggage-loading-into-carts-and-ulds": ("53-7062.00", {}),
    "airports-and-aviation-ground-handling-container-and-cargo-transport": ("53-7051.00", {}),
    "airports-and-aviation-ground-handling-walkaround-and-mro-inspection": ("49-3011.00", {}),
    "airports-and-aviation-ground-handling-cabin-cleaning-between-turns": ("53-7061.00", {}),
    "airports-and-aviation-ground-handling-catering-cart-swaps": ("53-7062.00", {}),
    "hospitals-sterile-processing-loading": ("31-9093.00", {}),
    "hospitals-supply-room-restock": ("53-7065.00", {}),
    "hospitals-meal-tray-collection": ("35-2021.00", {}),
    "hospitals-waste-and-sharps-handling": ("37-2012.00", {}),
    "hospitals-pharmacy-and-specimen-delivery": ("43-5021.00", {}),
    "hospitals-linen-handling": ("37-2012.00", {}),
    "hospitals-environment-of-care-rounds": ("49-9071.00", {}),
    "electronics-assembly-visual-inspection-after-aoi": ("51-9061.00", {}),
    "electronics-assembly-tester-load-and-unload": ("51-2022.00", {}),
    "electronics-assembly-kitting": ("51-2022.00", {}),
    "electronics-assembly-smt-reel-replenishment": ("51-2022.00", {}),
    "electronics-assembly-oven-and-coating-racks": ("51-2022.00", {}),
    "mining-and-quarrying-mining-loading-and-haul-equipment": ("47-5022.00", {}),
    "mining-and-quarrying-conveyor-inspection-and-maintenance-assist": ("49-9043.00", {}),
    "mining-and-quarrying-sampling-and-lab-prep": ("19-4031.00", {}),
    "mining-and-quarrying-explosive-charging": ("47-5032.00", {}),
    "education-libraries-and-museums-book-returns-and-reshelving": ("43-4121.00", dict(sites=20700)),
    "education-libraries-and-museums-teaching-lab-prep": ("19-4031.00", {}),
    "data-centers-power-cycling-and-reseating": ("49-2011.00", {}),
    "data-centers-cable-and-optics-swaps": ("49-2011.00", {}),
    "data-centers-drive-and-component-swaps": ("49-2011.00", {}),
    "data-centers-inspection-rounds": ("49-2011.00", {}),
    "data-centers-rack-builds-and-decommissioning": ("49-2011.00", {}),
    "firefighting-and-disaster-response-hose-handling-in-hot-zones": ("33-2011.00", {}),
    "firefighting-and-disaster-response-debris-search-and-removal": ("33-2011.00", {}),
    "water-and-wastewater-sampling": ("51-8031.00", {}),
    "water-and-wastewater-plant-inspection-rounds": ("51-8031.00", {}),
    "water-and-wastewater-chemical-delivery": ("51-8031.00", {}),
    "oil-gas-and-petrochemical-sampling-and-valve-tasks": ("51-8093.00", {}),
    "oil-gas-and-petrochemical-tool-and-spares-delivery": ("47-5071.00", {}),
    "oil-gas-and-petrochemical-platform-and-plant-rounds": ("51-8093.00", {}),
    "waste-recycling-and-hazardous-handling-litter-picking": ("53-7081.00", dict(site="moving")),
    "waste-recycling-and-hazardous-handling-recycling-sorting": ("53-7062.04", {}),
    "waste-recycling-and-hazardous-handling-chemical-drum-handling": ("47-4041.00", {}),
    "waste-recycling-and-hazardous-handling-building-abatement": ("47-4041.00", dict(site="moving", hours="1shift")),
    "waste-recycling-and-hazardous-handling-battery-and-e-waste-disassembly": ("51-2092.00", {}),
    "waste-recycling-and-hazardous-handling-medical-waste-plant-handling": ("53-7062.00", dict(sites=200)),
    "greenhouses-nurseries-and-vertical-farms-pot-spacing-and-moving": ("45-2092.00", {}),
    "greenhouses-nurseries-and-vertical-farms-transplanting": ("45-2092.00", {}),
    "greenhouses-nurseries-and-vertical-farms-grow-tray-handling-and-plant-checks": ("45-2092.00", {}),
    "pharma-and-medical-device-manufacturing-device-assembly-tending": ("51-2092.00", {}),
    "pharma-and-medical-device-manufacturing-cleanroom-material-transfer": ("53-7062.00", {}),
    "pharma-and-medical-device-manufacturing-line-changeover-support": ("51-9111.00", {}),
    "pharma-and-medical-device-manufacturing-in-process-qa-sampling-and-inspection": ("51-9061.00", {}),
    "cold-chain-and-freezers-freezer-case-picking": ("53-7065.00", {}),
    "cold-chain-and-freezers-mixed-pallet-build-in-the-cold": ("53-7062.00", {}),
    "cold-chain-and-freezers-dock-moves": ("53-7051.00", {}),
    "cold-chain-and-freezers-inventory-counts-and-temperature-checks": ("43-5111.00", {}),
    "aerospace-and-defense-manufacturing-drilling-and-fastening-assist": ("51-2011.00", {}),
    "aerospace-and-defense-manufacturing-visual-and-ndt-inspection": ("51-9061.00", {}),
    "aerospace-and-defense-manufacturing-sanding-and-surface-prep": ("51-9022.00", {}),
    "aerospace-and-defense-manufacturing-tool-control-and-fod-checks": ("51-9061.00", {}),
    "aerospace-and-defense-manufacturing-ply-and-kit-cutting-support": ("51-9031.00", {}),
    "venues-stadiums-and-events-post-event-trash": ("37-2011.00", {}),
    "venues-stadiums-and-events-concession-restocking": ("53-7065.00", {}),
    "telecom-and-network-sites-central-office-card-swaps": ("49-2022.00", {}),
    "rail-transit-and-fleet-maintenance-depot-part-swaps": ("49-3043.00", {}),
    "rail-transit-and-fleet-maintenance-interior-cleaning": ("53-7061.00", {}),
    "rail-transit-and-fleet-maintenance-underbody-and-wheel-inspection": ("49-3043.00", {}),
    "metals-foundry-and-steel-casting-shakeout-and-fettling": ("51-9022.00", {}),
    "metals-foundry-and-steel-furnace-and-die-maintenance-assist": ("51-4051.00", {}),
    "metals-foundry-and-steel-melt-sampling-and-temperature-probing": ("51-4051.00", {}),
    "metals-foundry-and-steel-coil-and-bar-labeling-and-checks": ("51-9061.00", {}),
    "paper-packaging-and-printing-stack-handling-and-palletizing": ("53-7062.00", {}),
    "paper-packaging-and-printing-roll-and-plate-changes": ("51-5112.00", {}),
    "paper-packaging-and-printing-core-and-waste-handling": ("53-7062.00", {}),
    "furniture-wood-and-building-products-panel-feeding-and-offloading": ("51-7042.00", {}),
    "furniture-wood-and-building-products-lumber-stacking-and-grading": ("51-7041.00", {}),
    "furniture-wood-and-building-products-sanding": ("51-9022.00", {}),
    "furniture-wood-and-building-products-assembly-kitting": ("53-7062.00", {}),
    "glass-ceramics-and-building-materials-inspection-sorting-and-packing": ("51-9061.00", {}),
    "glass-ceramics-and-building-materials-kiln-and-lehr-loading": ("51-9051.00", {}),
    "glass-ceramics-and-building-materials-lab-sampling": ("19-4031.00", {}),
    "chemicals-coatings-and-materials-drum-and-ibc-handling": ("53-7062.00", {}),
    "chemicals-coatings-and-materials-can-and-pail-filling-lines": ("51-9111.00", {}),
    "chemicals-coatings-and-materials-bag-and-drum-dumping": ("51-9023.00", {}),
    "chemicals-coatings-and-materials-process-sampling-and-rounds": ("51-9011.00", {}),
    "cash-and-secure-logistics-cash-cassette-handling": ("33-9032.00", {}),
    "semiconductor-and-cleanroom-foup-and-cassette-transport": ("51-9141.00", {}),
    "semiconductor-and-cleanroom-metrology-loading-and-checks": ("51-9141.00", {}),
    "semiconductor-and-cleanroom-reticle-and-consumables": ("51-9141.00", {}),
    "ports-and-maritime-container-lashing-and-unlashing": ("53-7062.00", {}),
    "ports-and-maritime-reefer-plug-in-and-monitoring": ("53-7062.00", {}),
    "ports-and-maritime-ship-stores-loading": ("53-7062.00", {}),
    "textiles-apparel-and-footwear-sewing-line-material-handling": ("53-7062.00", {}),
    "textiles-apparel-and-footwear-folding-and-bagging": ("51-9111.00", {}),
    "textiles-apparel-and-footwear-fabric-roll-changes": ("51-6064.00", {}),
    "textiles-apparel-and-footwear-footwear-last-handling": ("51-6041.00", {}),
    "veterinary-and-lab-animal-care-cage-wash": ("31-9096.00", {}),
    "veterinary-and-lab-animal-care-rack-transport": ("31-9096.00", {}),
    "veterinary-and-lab-animal-care-feed-water-and-health-checks": ("31-9096.00", {}),
    "nuclear-and-radiological-radiation-surveys": ("19-4051.02", {}),
    "nuclear-and-radiological-decommissioning-cutting-and-packing": ("47-4041.00", {}),
    "nuclear-and-radiological-radwaste-drum-handling": ("47-4041.00", {}),
    "nuclear-and-radiological-hot-cell-handling": ("19-4051.01", {}),
    "forestry-tree-planting": ("45-4011.00", {}),
    "forestry-nursery-seedling-handling": ("45-4011.00", dict(site="fixed")),
    "3d-printing-and-additive-farms-build-plate-swap": ("51-4081.00", {}),
    "3d-printing-and-additive-farms-powder-depowdering": ("51-4081.00", {}),
    "3d-printing-and-additive-farms-wash-and-cure": ("51-4081.00", {}),
    "3d-printing-and-additive-farms-sort-bag-label": ("51-9111.00", {}),
    "3d-printing-and-additive-farms-spool-and-resin-refill": ("51-4081.00", {}),
}

# O*NET Work Context elements (scale CX, 1-5) used for repeatability
REPEAT = {
    "4.C.3.b.7": ("Importance of repeating same tasks", +1),
    "4.C.2.d.1.i": ("Time spent making repetitive motions", +1),
    "4.C.3.d.3": ("Pace set by the speed of equipment", +1),
    "4.C.3.b.8": ("Freedom to set own tasks and priorities", -1),
}


def load_onet(path_wc: str, path_occ: str):
    titles = {r["O*NET-SOC Code"]: r["Title"] for r in csv.DictReader(open(path_occ, encoding="utf-8"))}
    vals: dict[str, dict[str, float]] = {}
    for r in csv.DictReader(open(path_wc, encoding="utf-8")):
        if r["Scale ID"] != "CX" or r["Element ID"] not in REPEAT or r.get("Recommend Suppress") == "Y":
            continue
        vals.setdefault(r["O*NET-SOC Code"], {})[r["Element ID"]] = float(r["Data Value"])
    return titles, vals


def onet_for(code: str, titles, vals):
    """Exact code if rated, else the mean of its rated detailed codes (e.g. 49-3023.01/.02)."""
    if code in vals and len(vals[code]) == len(REPEAT):
        return code, titles.get(code, code), vals[code]
    base = code.split(".")[0]
    subs = [c for c in vals if c.startswith(base + ".") and len(vals[c]) == len(REPEAT)]
    if not subs:
        raise SystemExit(f"No O*NET Work Context ratings for {code}")
    avg = {e: sum(vals[c][e] for c in subs) / len(subs) for e in REPEAT}
    return code, titles.get(code) or titles.get(subs[0], code), avg


def load_cbp(path: str):
    rows = {}
    with open(path, encoding="latin-1") as f:
        for r in csv.DictReader(f):
            if r["lfo"] != "-":
                continue

            def num(k):
                try:
                    return float(r[k])
                except (TypeError, ValueError):
                    return 0.0

            est20 = sum(num(k) for k in ["n20_49", "n50_99", "n100_249", "n250_499", "n500_999", "n1000"])
            emp = num("emp")
            emp_small = num("e<5") + num("e5_9") + num("e10_19")
            rows[r["naics"]] = dict(est=num("est"), est20=est20, emp=emp, emp20=max(emp - emp_small, 0))
    return rows


def norm(x, lo, hi):
    return max(0.0, min(1.0, (x - lo) / (hi - lo)))


def main():
    wc, occ, cbp_path = sys.argv[1:4]
    titles, vals = load_onet(wc, occ)
    cbp = load_cbp(cbp_path)
    data = json.loads(DATA.read_text())
    lf = {a["id"]: a.get("lf", 1.43) for a in data["apps"]}

    # industry site counts from CBP
    ind_sites = {}
    for name, cfg in IND.items():
        if "naics" in cfg:
            plus = [cbp[c] for c in cfg["naics"]]
            minus = [cbp[c] for c in cfg.get("minus", [])]
            est20 = sum(p["est20"] for p in plus) - sum(m["est20"] for m in minus)
            emp = sum(p["emp"] for p in plus) - sum(m["emp"] for m in minus)
            emp20 = sum(p["emp20"] for p in plus) - sum(m["emp20"] for m in minus)
            ind_sites[name] = dict(
                sites=est20,
                share20=emp20 / emp if emp else 1.0,
                src=f"Census County Business Patterns 2022, NAICS {', '.join(c.strip('/-') or 'all' for c in cfg['naics'])}"
                + (f" excl. {', '.join(c.strip('/') for c in cfg['minus'])}" if cfg.get("minus") else "")
                + ": establishments with 20+ employees",
                sourced=True,
            )
        else:
            ind_sites[name] = dict(sites=cfg.get("sites"), share20=1.0, src=cfg.get("siteSrc", cfg.get("note", "Estimate")), sourced=False)

    M = MODEL
    out_ind = {}
    for a in data["apps"]:
        code, ov = APP[a["id"]]
        cfg = IND[a["industry"]]
        site_info = dict(ind_sites[a["industry"]])
        if "sites" in ov:
            site_info.update(sites=ov["sites"], share20=1.0, sourced=False,
                             src=f"~{ov['sites']:,} sites (estimate)")
        site_type = ov.get("site", cfg["site"])
        hours_key = ov.get("hours", cfg["hours"])
        site_hours, hours_label = HOURS[hours_key]

        workers = a["workersK"] * 1000
        if "fte" in ov:
            fte_site = ov["fte"]
        else:
            fte_site = workers * site_info["share20"] / site_info["sites"]

        soc, title, wcv = onet_for(code, titles, vals)
        parts = {}
        for el, (label, sign) in REPEAT.items():
            v = norm(wcv[el], 1, 5)
            parts[label] = round(wcv[el], 2)
        r = (norm(wcv["4.C.3.b.7"], 1, 5) + norm(wcv["4.C.2.d.1.i"], 1, 5) + norm(wcv["4.C.3.d.3"], 1, 5)
             + (1 - norm(wcv["4.C.3.b.8"], 1, 5))) / 4
        repeat = round(r * 100)

        loaded_hr = a["wageK"] * 1000 * lf[a["id"]] / M["paidHoursPerFte"]
        robot_cap = site_hours * M["robotAvailability"] * M["robotSpeed"] * M["siteFactor"][site_type]
        task_hours = fte_site * M["paidHoursPerFte"] * M["coverage"][a["doable"]]
        covered = min(task_hours, robot_cap)
        util = covered / robot_cap if robot_cap else 0
        labor_per_robot = covered * loaded_hr
        price = labor_per_robot * (1 - M["customerSavings"]) / 12
        robots_per_site = task_hours / robot_cap if robot_cap else 0

        econ = norm(math.log(max(price, 1)), math.log(M["priceFloor"]), math.log(M["priceCap"]))
        fit = round(100 * (M["fitWeights"]["economics"] * econ + M["fitWeights"]["repeatability"] * r))

        a.update(
            loadedHourly=round(loaded_hr, 2),
            soc=soc,
            socTitle=title,
            repeatability=repeat,
            repeatParts=parts,
            siteType=site_type,
            siteHours=site_hours,
            siteHoursLabel=hours_label,
            sites=round(site_info["sites"]),
            sitesSource=site_info["src"],
            sitesSourced=site_info["sourced"] and "fte" not in ov,
            ftePerSite=round(fte_site, 3),
            robotsPerSite=round(robots_per_site, 2),
            utilization=round(util, 3),
            laborPerRobot=round(labor_per_robot),
            maxRobotPrice=round(price),
            fit=fit,
        )
        out_ind[a["industry"]] = dict(siteType=cfg["site"], hours=hours_label)

    # ---- site bundles: one robot shares every robot-doable task at the same kind of site
    bundles = []
    for name, cfg in IND.items():
        apps = [a for a in data["apps"] if a["industry"] == name and a["doable"] != "N"
                and "sites" not in APP[a["id"]][1] and "fte" not in APP[a["id"]][1]
                and "site" not in APP[a["id"]][1] and "hours" not in APP[a["id"]][1]]
        if not apps:
            continue
        site_hours, hours_label = HOURS[cfg["hours"]]
        robot_cap = site_hours * M["robotAvailability"] * M["robotSpeed"] * M["siteFactor"][cfg["site"]]
        task_hours = [a["ftePerSite"] * M["paidHoursPerFte"] * M["coverage"][a["doable"]] for a in apps]
        total = sum(task_hours)
        # the robot takes the highest-value tasks first until its hours are full
        left, value = robot_cap, 0.0
        for h, a in sorted(zip(task_hours, apps), key=lambda x: -x[1]["loadedHourly"]):
            take = min(h, left)
            value += take * a["loadedHourly"]
            left -= take
        covered = robot_cap - left
        price = value * (1 - M["customerSavings"]) / 12
        best = max(apps, key=lambda a: a["maxRobotPrice"])
        bundles.append(dict(
            industry=name, sector=apps[0]["sector"], tasks=len(apps), siteType=cfg["site"], hoursLabel=hours_label,
            sites=apps[0]["sites"], ftePerSite=round(total / M["paidHoursPerFte"], 2),
            robotsPerSite=round(total / robot_cap, 2), utilization=round(covered / robot_cap, 3),
            maxRobotPrice=round(price), bestSingle=best["name"], bestSinglePrice=best["maxRobotPrice"],
        ))
    bundles.sort(key=lambda b: -b["maxRobotPrice"])
    data["bundles"] = bundles

    data["fitModel"] = dict(
        **{k: v for k, v in M.items()},
        hoursProfiles={k: dict(hours=v[0], label=v[1]) for k, v in HOURS.items()},
        repeatabilityElements={k: v[0] for k, v in REPEAT.items()},
        sources=[
            "O*NET 31.0 Database, Work Context (U.S. Department of Labor, CC BY 4.0)",
            "U.S. Census Bureau, County Business Patterns 2022",
            "BLS Occupational Employment and Wage Statistics; BLS Employer Costs for Employee Compensation",
        ],
    )
    DATA.write_text(json.dumps(data, indent=1, ensure_ascii=False))
    print("scored", len(data["apps"]))


if __name__ == "__main__":
    main()
