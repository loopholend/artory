import os
import csv
import json
import re
import urllib.parse

def clean_str(val):
    if not val:
        return ""
    val = val.strip()
    return val

def parse_list(val):
    if not val:
        return []
    # If val is enclosed in brackets or dict-like
    if val.startswith('{') or val.startswith('['):
        # Extract keys or items
        items = re.findall(r'[\'"]?([a-zA-Z0-9\s\-–]+)[\'"]?(?:\:\d+)?', val)
        cleaned = [i.strip() for i in items if i.strip() and not i.isdigit()]
        return cleaned
    parts = [p.strip() for p in val.split(',') if p.strip()]
    return parts

def main():
    print("Reading PainterPalette.csv...")
    with open('PainterPalette.csv', mode='r', encoding='utf-8', errors='replace') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    total = len(rows)
    print(f"Total rows in CSV: {total}")
    user_count = round(total * 0.90)  # 9325
    mentor_count = total - user_count # 1036
    print(f"Dividing into {user_count} users (90%) and {mentor_count} mentors (10%)...")

    # Known seed user IDs and accounts for relational integrity with seed_data.json
    seed_users = [
        {"id": "6a16a5a3993e0349e09262bc", "username": "admin", "email": "admin@artory.com", "role": "admin"},
        {"id": "6a16a5a3993e0349e09262be", "username": "aimentor_official", "email": "aimentor@artory.com", "role": "mentor"},
        {"id": "6a16a5a3993e0349e09262bf", "username": "pro_artist_mike", "email": "mike@artory.com", "role": "mentor"},
        {"id": "6a16a5a3993e0349e09262c0", "username": "prajwalmeshram", "email": "prajwalmeshram@artory.com", "role": "user"},
        {"id": "6a16a5a3993e0349e09262c1", "username": "mahakmarmat", "email": "mahakmarmat@artory.com", "role": "user"},
        {"id": "6a16a5a3993e0349e09262c2", "username": "pratiksingh", "email": "pratiksingh@artory.com", "role": "user"},
        {"id": "6a16a5a3993e0349e09262c3", "username": "parichitahirwal", "email": "parichitahirwal@artory.com", "role": "user"},
        {"id": "6a16a5a3993e0349e09262c4", "username": "pranjalpal", "email": "pranjalpal@artory.com", "role": "user"},
        {"id": "6a300638c969ec266a78588f", "username": "admin_seed", "email": "admin_seed@artory.com", "role": "admin"},
        {"id": "6a300638c969ec266a785891", "username": "vincent_van", "email": "vincent@artory.com", "role": "mentor"},
        {"id": "6a300638c969ec266a785892", "username": "art_collector", "email": "collector@artory.com", "role": "user"},
        {"id": "6a7f38fa69faff7232067aab", "username": "prajwal_m", "email": "prajwal_m@artory.com", "role": "user"},
    ]

    default_password_hash = os.environ.get("SEED_DEFAULT_PASSWORD_HASH", "")
    if not default_password_hash:
        seed_password = os.environ.get("SEED_DEFAULT_PASSWORD", "")
        if not seed_password:
            raise SystemExit("Set SEED_DEFAULT_PASSWORD_HASH or SEED_DEFAULT_PASSWORD before running.")
        try:
            import bcrypt
            default_password_hash = bcrypt.hashpw(seed_password.encode("utf-8"), bcrypt.gensalt(10)).decode("utf-8")
        except ImportError:
            raise SystemExit("Install bcrypt or set SEED_DEFAULT_PASSWORD_HASH directly.")

    used_usernames = set()
    used_emails = set()
    for su in seed_users:
        used_usernames.add(su["username"])
        used_emails.add(su["email"])

    users_list = []
    mentors_list = []

    # 1. Process 9,325 Users
    for i in range(user_count):
        row = rows[i]
        artist_raw = clean_str(row.get('artist', '')) or f"Artist {i+1}"
        nationality = clean_str(row.get('Nationality', ''))
        citizenship = clean_str(row.get('citizenship', ''))
        birth_place = clean_str(row.get('birth_place', ''))
        styles = clean_str(row.get('styles', ''))
        movement = clean_str(row.get('movement', ''))
        occupations = clean_str(row.get('occupations', ''))
        birth_year = clean_str(row.get('birth_year', ''))
        death_year = clean_str(row.get('death_year', ''))
        wikiart_count = clean_str(row.get('wikiart_pictures_count', ''))
        contemporary = clean_str(row.get('Contemporary', ''))

        # Determine _id, username, email, role
        if i < len(seed_users):
            su = seed_users[i]
            user_id = su["id"]
            username = su["username"]
            email = su["email"]
            role = su["role"]
        else:
            user_id = None
            role = "user"
            slug = re.sub(r'[^a-zA-Z0-9]+', '_', artist_raw).strip('_').lower()
            if not slug:
                slug = f"artist_{i+1}"
            username = slug
            if username in used_usernames:
                username = f"{slug}_{i+1}"
            used_usernames.add(username)
            email = f"{username}@artory.art"
            if email in used_emails:
                email = f"{username}_{i+1}@artory.art"
            used_emails.add(email)

        # Age calculation with fallback common value
        age = None
        try:
            if birth_year and death_year:
                calc_age = round(float(death_year) - float(birth_year))
                if 18 <= calc_age <= 100:
                    age = calc_age
        except Exception:
            pass
        if age is None:
            # Common realistic artist age (between 22 and 60)
            age = 22 + (i % 38)

        # Bio with fallback
        bio_parts = []
        origin = birth_place or citizenship or nationality
        if origin:
            bio_parts.append(f"Artist based in/from {origin}.")
        if movement or styles:
            style_str = movement or styles
            bio_parts.append(f"Specializes in {style_str}.")
        if occupations:
            bio_parts.append(f"Work spans {occupations}.")
        if bio_parts:
            bio = f"{artist_raw} — " + " ".join(bio_parts)
        else:
            bio = f"{artist_raw} is a passionate visual artist exploring classical, contemporary, and digital styles."

        # Skills & Art Interests
        raw_skills = parse_list(occupations) + parse_list(styles)
        skills = list(dict.fromkeys([s for s in raw_skills if len(s) > 1]))[:6]
        if not skills:
            skills = ["Drawing", "Painting", "Illustration"]

        raw_interests = parse_list(movement) + parse_list(styles)
        art_interests = list(dict.fromkeys([s for s in raw_interests if len(s) > 1]))[:6]
        if not art_interests:
            art_interests = ["Contemporary Art", "Traditional Art"]

        # Avatar
        encoded_uname = urllib.parse.quote(username)
        profile_image = f"https://api.dicebear.com/9.x/avataaars/svg?seed={encoded_uname}"
        cover_image = "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200"

        # Verification status
        is_verified = False
        try:
            if wikiart_count and float(wikiart_count) >= 15:
                is_verified = True
        except Exception:
            pass
        if contemporary.lower() == 'yes':
            is_verified = True

        user_doc = {
            "username": username,
            "email": email,
            "password": default_password_hash,
            "age": age,
            "bio": bio[:500],
            "profileImage": profile_image,
            "coverImage": cover_image,
            "skills": skills,
            "artInterests": art_interests,
            "followers": [],
            "following": [],
            "isVerified": is_verified,
            "role": role,
            "socialLinks": {
                "instagram": f"https://instagram.com/{username}",
                "twitter": f"https://twitter.com/{username}",
                "website": f"https://artory.art/{username}"
            }
        }
        if user_id:
            user_doc["_id"] = {"$oid": user_id}

        users_list.append(user_doc)

    # 2. Process 1,036 Mentors
    for j in range(user_count, total):
        row = rows[j]
        m_idx = j - user_count
        name = clean_str(row.get('artist', '')) or f"Mentor {m_idx + 1}"
        nationality = clean_str(row.get('Nationality', ''))
        citizenship = clean_str(row.get('citizenship', ''))
        birth_place = clean_str(row.get('birth_place', ''))
        styles = clean_str(row.get('styles', ''))
        movement = clean_str(row.get('movement', ''))
        occupations = clean_str(row.get('occupations', ''))
        first_year = clean_str(row.get('FirstYear', ''))
        last_year = clean_str(row.get('LastYear', ''))
        wikiart_count = clean_str(row.get('wikiart_pictures_count', ''))

        # Bio
        origin = birth_place or citizenship or nationality or "International"
        style_focus = movement or styles or "Classical & Contemporary Art"
        bio = f"{name} is an accomplished artist and mentor from {origin}, specializing in {style_focus}. Experienced in masterclasses, portfolio critiques, and foundational technique guidance."

        # Tags
        raw_tags = [t.lower() for t in (parse_list(styles) + parse_list(movement) + parse_list(occupations))]
        tags = list(dict.fromkeys([t for t in raw_tags if len(t) > 2]))[:8]
        if not tags:
            tags = ["art", "mentorship", "painting", "drawing"]

        # Skills
        raw_skills = parse_list(occupations) + parse_list(styles)
        skills = list(dict.fromkeys([s for s in raw_skills if len(s) > 2]))[:6]
        if not skills:
            skills = ["Fine Art", "Technique Mentoring", "Composition", "Color Theory"]

        # Teaching Categories
        raw_cats = parse_list(movement) + parse_list(styles)
        categories = list(dict.fromkeys([c for c in raw_cats if len(c) > 2]))[:4]
        if not categories:
            categories = ["Visual Arts", "Painting", "Illustration"]

        # Experience
        exp = 0
        try:
            if first_year and last_year:
                calc_exp = round(float(last_year) - float(first_year))
                if 0 < calc_exp <= 50:
                    exp = calc_exp
        except Exception:
            pass
        if exp == 0:
            exp = 5 + (m_idx % 20) # Common realistic 5-24 years

        # Rating (4.5 - 4.9)
        rating = round(4.5 + ((m_idx % 5) * 0.1), 1)

        # Review Count
        review_count = 15 + (m_idx % 50)
        try:
            if wikiart_count and float(wikiart_count) > 0:
                review_count = min(350, max(5, round(float(wikiart_count))))
        except Exception:
            pass

        # Price ($20 - $70/hr)
        price = 20 + ((m_idx % 6) * 10)

        encoded_name = urllib.parse.quote(name)
        profile_image = f"https://api.dicebear.com/9.x/personas/svg?seed={encoded_name}"

        clean_slug = re.sub(r'[^a-zA-Z0-9]+', '', name).lower()
        mentor_doc = {
            "name": name,
            "bio": bio[:600],
            "profileImage": profile_image,
            "tags": tags,
            "skills": skills,
            "teachingCategories": categories,
            "experience": exp,
            "rating": rating,
            "reviewCount": review_count,
            "price": price,
            "isAvailable": True,
            "socialLinks": {
                "instagram": f"https://instagram.com/{clean_slug}",
                "twitter": f"https://twitter.com/{clean_slug}",
                "website": f"https://artory.art/mentor/{clean_slug}",
                "youtube": f"https://youtube.com/@{clean_slug}"
            },
            "followers": []
        }
        mentors_list.append(mentor_doc)

    print(f"Generated {len(users_list)} user documents.")
    print(f"Generated {len(mentors_list)} mentor documents.")
    print(f"Total: {len(users_list) + len(mentors_list)}")

    output_path = 'server/scripts/palette_data.json'
    print(f"Saving to {output_path}...")
    with open(output_path, 'w', encoding='utf-8') as out_f:
        json.dump({
            "users": users_list,
            "mentors": mentors_list
        }, out_f, indent=None)

    print("Successfully generated palette_data.json!")

if __name__ == '__main__':
    main()
