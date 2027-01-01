// Les deux sources restent indépendantes ; seules les variables communes sont harmonisées.
const number = (row, key) => {
    const raw = row[key];
    if (raw === undefined || raw.trim() === "" || !Number.isFinite(Number(raw))) {
        throw new Error("Valeur numérique invalide : " + key);
    }
    return Number(raw);
};

const text = (row, key) => {
    if (!row[key]?.trim()) throw new Error("Valeur manquante : " + key);
    return row[key].trim();
};

function ssma(row) {
    return {
        ...row,
        age: number(row, "Age"),
        gender: text(row, "Gender"),
        social_media_hours: number(row, "Avg_Daily_Usage_Hours"),
        sleep_hours: number(row, "Sleep_Hours_Per_Night"),
        Country: text(row, "Country"),
        Most_Used_Platform: text(row, "Most_Used_Platform"),
        Academic_Level: text(row, "Academic_Level"),
        Relationship_Status: text(row, "Relationship_Status")
    };
}

function productivity(row) {
    const fields = ["age", "social_media_hours", "sleep_hours", "study_hours_per_day",
        "phone_usage_hours", "youtube_hours", "gaming_hours", "exercise_minutes"];
    return { ...row, gender: text(row, "gender"),
        ...Object.fromEntries(fields.map(key => [key, number(row, key)])) };
}

async function read(path, convert) {
    const rows = await d3.csv(path, convert);
    if (!rows.length) throw new Error("CSV vide");
    return rows;
}

export async function loadData() {
    const sources = [
        ["students", "Data/clean/students_clean.csv", ssma],
        ["productivity", "Data/clean/productivity_clean.csv", productivity]
    ];
    const result = await Promise.all(sources.map(async ([key, path, convert]) => {
        try {
            return [key, { rows: await read(path, convert), error: null }];
        } catch (error) {
            console.error(path, error);
            return [key, { rows: [], error: path + " — " + error.message }];
        }
    }));
    return Object.fromEntries(result);
}
