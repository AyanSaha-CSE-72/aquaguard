"""A small, explicit Bayesian network for educational risk screening.

The conditional probabilities are illustrative assumptions, not empirically
calibrated water-safety thresholds. They must be replaced with validated data
before the output is used for operational public-health decisions.
"""

from __future__ import annotations

import itertools
import random
from functools import lru_cache

from pgmpy.factors.discrete import TabularCPD
from pgmpy.inference import VariableElimination
from pgmpy.models import DiscreteBayesianNetwork


STATES: dict[str, list[str]] = {
    "Rainfall": ["low", "high"],
    "Source": ["piped", "tube_well", "dug_well", "surface"],
    "Sanitation": ["low", "high"],
    "Environment": ["low", "high"],
    "Turbidity": ["normal", "elevated"],
    "Physical": ["low", "high"],
    "PH": ["normal", "out_of_range"],
    "Conductivity": ["normal", "elevated"],
    "Chemical": ["low", "high"],
    "Microbiology": ["low", "high"],
    "EcoliTest": ["negative", "positive"],
    "Risk": ["low", "high"],
}

SOURCE_PRIORS = [0.20, 0.35, 0.20, 0.25]
SOURCE_VULNERABILITY = {
    "piped": 0.08,
    "tube_well": 0.27,
    "dug_well": 0.48,
    "surface": 0.68,
}


def _binary_cpd(variable: str, parent: str, p_high_by_parent: list[float]) -> TabularCPD:
    return TabularCPD(
        variable=variable,
        variable_card=2,
        values=[[1 - p for p in p_high_by_parent], p_high_by_parent],
        evidence=[parent],
        evidence_card=[len(STATES[parent])],
        state_names={variable: STATES[variable], parent: STATES[parent]},
    )


@lru_cache(maxsize=1)
def build_model() -> DiscreteBayesianNetwork:
    edges = [
        ("Rainfall", "Environment"),
        ("Source", "Environment"),
        ("Sanitation", "Environment"),
        ("Environment", "Turbidity"),
        ("Turbidity", "Physical"),
        ("PH", "Chemical"),
        ("Conductivity", "Chemical"),
        ("Environment", "Microbiology"),
        ("Microbiology", "EcoliTest"),
        ("Environment", "Risk"),
        ("Physical", "Risk"),
        ("Chemical", "Risk"),
        ("Microbiology", "Risk"),
    ]
    model = DiscreteBayesianNetwork(edges)
    cpds: list[TabularCPD] = [
        TabularCPD(
            "Rainfall", 2, [[0.72], [0.28]], state_names={"Rainfall": STATES["Rainfall"]}
        ),
        TabularCPD(
            "Source",
            4,
            [[p] for p in SOURCE_PRIORS],
            state_names={"Source": STATES["Source"]},
        ),
        TabularCPD(
            "Sanitation",
            2,
            [[0.68], [0.32]],
            state_names={"Sanitation": STATES["Sanitation"]},
        ),
    ]

    env_parents = ["Rainfall", "Source", "Sanitation"]
    env_probabilities = []
    for rain, source, sanitation in itertools.product(
        STATES["Rainfall"], STATES["Source"], STATES["Sanitation"]
    ):
        rain_factor = 0.25 if rain == "high" else 0.0
        sanitation_factor = 0.48 if sanitation == "high" else 0.0
        source_factor = SOURCE_VULNERABILITY[source]
        probability = 1 - (1 - 0.025) * (1 - rain_factor) * (1 - source_factor) * (
            1 - sanitation_factor
        )
        env_probabilities.append(probability)
    cpds.append(
        TabularCPD(
            "Environment",
            2,
            [[1 - p for p in env_probabilities], env_probabilities],
            evidence=env_parents,
            evidence_card=[len(STATES[parent]) for parent in env_parents],
            state_names={parent: STATES[parent] for parent in env_parents}
            | {"Environment": STATES["Environment"]},
        )
    )

    cpds.extend(
        [
            _binary_cpd("Turbidity", "Environment", [0.15, 0.66]),
            _binary_cpd("Physical", "Turbidity", [0.06, 0.82]),
            TabularCPD(
                "PH",
                2,
                [[0.89], [0.11]],
                state_names={"PH": STATES["PH"]},
            ),
            TabularCPD(
                "Conductivity",
                2,
                [[0.78], [0.22]],
                state_names={"Conductivity": STATES["Conductivity"]},
            ),
        ]
    )

    chemical_probabilities = [
        0.02 if ph == "normal" and conductivity == "normal" else
        0.28 if ph == "out_of_range" and conductivity == "elevated" else
        0.16
        for ph, conductivity in itertools.product(STATES["PH"], STATES["Conductivity"])
    ]
    cpds.append(
        TabularCPD(
            "Chemical",
            2,
            [[1 - p for p in chemical_probabilities], chemical_probabilities],
            evidence=["PH", "Conductivity"],
            evidence_card=[2, 2],
            state_names={
                "Chemical": STATES["Chemical"],
                "PH": STATES["PH"],
                "Conductivity": STATES["Conductivity"],
            },
        )
    )
    cpds.extend(
        [
            _binary_cpd("Microbiology", "Environment", [0.025, 0.58]),
            _binary_cpd("EcoliTest", "Microbiology", [0.005, 0.92]),
        ]
    )

    risk_probabilities = []
    for environment, physical, chemical, microbiology in itertools.product(
        STATES["Environment"],
        STATES["Physical"],
        STATES["Chemical"],
        STATES["Microbiology"],
    ):
        p_low = 1 - 0.035
        p_low *= 1 - (0.43 if environment == "high" else 0)
        p_low *= 1 - (0.18 if physical == "high" else 0)
        p_low *= 1 - (0.14 if chemical == "high" else 0)
        p_low *= 1 - (0.76 if microbiology == "high" else 0)
        risk_probabilities.append(1 - p_low)
    cpds.append(
        TabularCPD(
            "Risk",
            2,
            [[1 - p for p in risk_probabilities], risk_probabilities],
            evidence=["Environment", "Physical", "Chemical", "Microbiology"],
            evidence_card=[2, 2, 2, 2],
            state_names={
                "Risk": STATES["Risk"],
                "Environment": STATES["Environment"],
                "Physical": STATES["Physical"],
                "Chemical": STATES["Chemical"],
                "Microbiology": STATES["Microbiology"],
            },
        )
    )
    model.add_cpds(*cpds)
    if not model.check_model():
        raise RuntimeError("The AquaGuard Bayesian network failed validation.")
    return model


def evidence_from_inputs(values: dict) -> dict[str, str]:
    evidence: dict[str, str] = {}
    if values["recent_rainfall"] != "unknown":
        evidence["Rainfall"] = "high" if values["recent_rainfall"] == "yes" else "low"
    if values["source_type"] != "unknown":
        evidence["Source"] = values["source_type"]
    if values["sanitation_risk"] != "unknown":
        evidence["Sanitation"] = (
            "high" if values["sanitation_risk"] == "yes" else "low"
        )
    if values["turbidity_ntu"] is not None:
        evidence["Turbidity"] = (
            "elevated" if values["turbidity_ntu"] > 5 else "normal"
        )
    if values["ph"] is not None:
        evidence["PH"] = (
            "out_of_range" if values["ph"] < 6.5 or values["ph"] > 8.5 else "normal"
        )
    if values["conductivity_us_cm"] is not None:
        evidence["Conductivity"] = (
            "elevated" if values["conductivity_us_cm"] > 1500 else "normal"
        )
    if values["ecoli_result"] != "not_tested":
        evidence["EcoliTest"] = values["ecoli_result"]
    return evidence


def _sample_state(variable: str, assignment: dict[str, str], rng: random.Random) -> str:
    cpd = build_model().get_cpds(variable)
    parents = cpd.variables[1:]
    column = 0
    for parent in parents:
        column = column * len(STATES[parent]) + STATES[parent].index(assignment[parent])
    probabilities = cpd.values.reshape((len(STATES[variable]), -1))[:, column]
    return rng.choices(STATES[variable], weights=probabilities.tolist(), k=1)[0]


def likelihood_weighting(evidence: dict[str, str], samples: int = 8000, seed: int = 17) -> float:
    """Approximate P(Risk=high | evidence) using reproducible likelihood weighting."""
    rng = random.Random(seed)
    order = [
        "Rainfall", "Source", "Sanitation", "Environment", "Turbidity", "Physical",
        "PH", "Conductivity", "Chemical", "Microbiology", "EcoliTest", "Risk",
    ]
    weighted_high = 0.0
    total_weight = 0.0
    model = build_model()
    for _ in range(samples):
        assignment: dict[str, str] = {}
        weight = 1.0
        for variable in order:
            if variable in evidence:
                state = evidence[variable]
                cpd = model.get_cpds(variable)
                parents = cpd.variables[1:]
                column = 0
                for parent in parents:
                    column = column * len(STATES[parent]) + STATES[parent].index(assignment[parent])
                state_index = STATES[variable].index(state)
                probability = cpd.values.reshape((len(STATES[variable]), -1))[
                    state_index, column
                ]
                weight *= float(probability)
                assignment[variable] = state
            else:
                assignment[variable] = _sample_state(variable, assignment, rng)
        total_weight += weight
        if assignment["Risk"] == "high":
            weighted_high += weight
    if total_weight == 0:
        raise RuntimeError("No weighted samples matched the supplied evidence.")
    return weighted_high / total_weight


def infer_risk(values: dict, approximate_samples: int = 8000) -> tuple[float, float, dict[str, str]]:
    evidence = evidence_from_inputs(values)
    posterior = VariableElimination(build_model()).query(
        variables=["Risk"], evidence=evidence, show_progress=False
    )
    high_index = STATES["Risk"].index("high")
    exact = float(posterior.values[high_index])
    approximate = likelihood_weighting(evidence, samples=approximate_samples)
    return exact, approximate, evidence


def network_definition() -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    labels = {
        "Rainfall": ("Rainfall", "evidence", "Recent rainfall observation"),
        "Source": ("Source type", "evidence", "Water source vulnerability prior"),
        "Sanitation": ("Sanitation risk", "evidence", "Nearby sanitation concern"),
        "Environment": ("Environmental risk", "environment", "Combined environmental context"),
        "Turbidity": ("Turbidity", "evidence", "Measured turbidity category"),
        "Physical": ("Physical concern", "environment", "Physical indicator signal"),
        "PH": ("pH", "evidence", "pH outside the 6.5-8.5 screening range"),
        "Conductivity": ("Conductivity", "evidence", "Elevated conductivity category"),
        "Chemical": ("Chemical concern", "environment", "Combined screening indicators"),
        "Microbiology": ("Microbiological risk", "environment", "Latent microbial concern"),
        "EcoliTest": ("E. coli test", "evidence", "Observed test result"),
        "Risk": ("Potential contamination", "output", "Overall model outcome"),
    }
    nodes = [
        {"id": key, "label": title, "group": group, "description": description}
        for key, (title, group, description) in labels.items()
    ]
    model = build_model()
    edges = [{"source": parent, "target": child} for parent, child in model.edges()]
    return nodes, edges
