from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from datetime import datetime

MONGO_URL = "mongodb://localhost:27017/"
client = AsyncIOMotorClient(MONGO_URL)
db = client.sports_statistics

teams_col = db.teams
players_col = db.players
matches_col = db.matches

async def get_all_teams():
    teams = await teams_col.find({}).to_list(length=100)
    for team in teams:
        team["id"] = str(team["_id"])
        del team["_id"]
    return teams

async def add_new_team(name: str, city: str, stadium: str, coach: str, founded_year: int):
    new_team = {
        "name": name,
        "city": city,
        "stadium": stadium,
        "coach": coach,
        "founded_year": founded_year
    }
    result = await teams_col.insert_one(new_team)
    return str(result.inserted_id)

async def get_all_players(position: str = "Всі"):
    pipeline = []
    if position != "Всі":
        pipeline.append({"$match": {"position": position}})

    pipeline.extend([
        {"$lookup": {
            "from": "teams",
            "localField": "team_id",
            "foreignField": "_id",
            "as": "team_info"
        }},
        {"$unwind": {"path": "$team_info", "preserveNullAndEmptyArrays": True}},
        {"$project": {
            "_id": 0,
            "id": {"$toString": "$_id"},
            "full_name": 1, "position": 1, "jersey_number": 1,
            "is_injured": 1, "status": 1, "skills": 1,
            "season_stats": 1, "contract_date": 1,
            "team_name": {"$ifNull": ["$team_info.name", "Вільний агент"]}
        }}
    ])
    return await players_col.aggregate(pipeline).to_list(length=100)

async def add_new_player(full_name: str, position: str, team_id: str, jersey_number: int, skills: list):
    new_player = {
        "team_id": ObjectId(team_id) if team_id else None,
        "full_name": full_name,
        "position": position,
        "jersey_number": jersey_number,
        "is_injured": False,
        "status": "active",
        "skills": skills,
        "season_stats": {
            "matches_played": 0, "goals": 0, "assists": 0, "yellow_cards": 0
        },
        "contract_date": datetime.utcnow().isoformat() + "Z"
    }
    result = await players_col.insert_one(new_player)
    return str(result.inserted_id)

async def get_all_matches():
    pipeline = [
        {"$lookup": {
            "from": "teams",
            "localField": "home_team_id",
            "foreignField": "_id",
            "as": "home"
        }},
        {"$lookup": {
            "from": "teams",
            "localField": "away_team_id",
            "foreignField": "_id",
            "as": "away"
        }},
        {"$unwind": "$home"},
        {"$unwind": "$away"},
        {"$project": {
            "_id": 0,
            "id": {"$toString": "$_id"},
            "date": 1, "status": 1, "score": 1,
            "home_team_name": "$home.name",
            "away_team_name": "$away.name",
            "events": {
                "$map": {
                    "input": "$events",
                    "as": "e",
                    "in": {
                        "minute": "$$e.minute",
                        "type": "$$e.type",
                        "player_id": {"$toString": "$$e.player_id"}
                    }
                }
            }
        }},
        {"$sort": {"date": -1}}
    ]
    return await matches_col.aggregate(pipeline).to_list(length=50)

async def create_match(home_id: str, away_id: str, date: str):
    new_match = {
        "date": date,
        "home_team_id": ObjectId(home_id),
        "away_team_id": ObjectId(away_id),
        "status": "scheduled",
        "score": {"home": 0, "away": 0},
        "events": []
    }
    result = await matches_col.insert_one(new_match)
    return str(result.inserted_id)

async def add_match_event(match_id: str, player_id: str, event_type: str, minute: int):
    m_id = ObjectId(match_id)
    p_id = ObjectId(player_id)

    new_event = {
        "minute": minute,
        "type": event_type,
        "player_id": p_id
    }

    await matches_col.update_one(
        {"_id": m_id},
        {"$push": {"events": new_event}, "$set": {"status": "completed"}}
    )

    stat_field = {"goal": "goals", "yellow_card": "yellow_cards", "assist": "assists"}.get(event_type)
    if stat_field:
        await players_col.update_one({"_id": p_id}, {"$inc": {f"season_stats.{stat_field}": 1}})

    if event_type == "goal":
        player = await players_col.find_one({"_id": p_id})
        match = await matches_col.find_one({"_id": m_id})
        if player and match:
            side = "home" if player["team_id"] == match["home_team_id"] else "away"
            await matches_col.update_one({"_id": m_id}, {"$inc": {f"score.{side}": 1}})
    return True

async def get_top_scorers(limit: int = 3):
    pipeline = [
        {"$sort": {"season_stats.goals": -1}},
        {"$limit": limit},
        {"$project": {
            "_id": 0, "full_name": 1, "position": 1,
            "goals": "$season_stats.goals"
        }}
    ]
    return await players_col.aggregate(pipeline).to_list(length=limit)

async def update_player_stat_manual(full_name: str, field: str, inc: int = 1):
    await players_col.update_one({"full_name": full_name}, {"$inc": {f"season_stats.{field}": inc}})
    return True