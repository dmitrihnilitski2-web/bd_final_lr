from fastapi import FastAPI, Request, HTTPException, status
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from typing import List, Optional

from database import (
    get_all_teams, add_new_team,
    get_all_players, get_top_scorers, add_new_player, update_player_stat_manual,
    get_all_matches, create_match, add_match_event
)

app = FastAPI(
    title="Sports DB Premium API",
    description="Професійна система управління футбольною статистикою",
    version="3.1.0"
)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

class TeamCreate(BaseModel):
    name: str = Field(..., min_length=2, json_schema_extra={"example": "Динамо Київ"})
    city: str = Field(..., json_schema_extra={"example": "Київ"})
    stadium: str = Field(..., json_schema_extra={"example": "НСК Олімпійський"})
    coach: str = Field(..., json_schema_extra={"example": "Олександр Шовковський"})
    founded_year: int = Field(..., gt=1800, lt=2100)

class PlayerCreate(BaseModel):
    full_name: str = Field(..., json_schema_extra={"example": "Микола Шапаренко"})
    position: str = Field(..., json_schema_extra={"example": "Півзахисник"})
    team_id: str = Field(..., description="ID команди з MongoDB")
    jersey_number: int = Field(..., ge=1, le=99)
    skills: List[str] = Field(default_factory=list)

class PlayerStatUpdate(BaseModel):
    full_name: str
    field: str
    increment: int = 1

class MatchCreate(BaseModel):
    home_team_id: str
    away_team_id: str
    date: str = Field(..., json_schema_extra={"example": "2026-03-25T19:00:00Z"})

class EventAdd(BaseModel):
    match_id: str
    player_id: str
    event_type: str = Field(..., pattern="^(goal|yellow_card|assist)$")
    minute: int = Field(..., ge=1, le=120)

@app.get("/")
async def render_homepage(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html"
    )

@app.get("/api/teams")
async def api_get_teams():
    return await get_all_teams()

@app.post("/api/teams/add", status_code=status.HTTP_201_CREATED)
async def api_add_team(team: TeamCreate):
    new_id = await add_new_team(
        team.name, team.city, team.stadium, team.coach, team.founded_year
    )
    return {"status": "success", "id": new_id}

@app.get("/api/players")
async def api_get_players(position: str = "Всі"):
    return await get_all_players(position)

@app.get("/api/players/top-scorers")
async def api_get_top_scorers():
    return await get_top_scorers()

@app.post("/api/players/add", status_code=status.HTTP_201_CREATED)
async def api_add_player(p: PlayerCreate):
    new_id = await add_new_player(
        p.full_name, p.position, p.team_id, p.jersey_number, p.skills
    )
    return {"status": "success", "id": new_id}

@app.post("/api/players/manual-update")
async def api_manual_update(u: PlayerStatUpdate):
    await update_player_stat_manual(u.full_name, u.field, u.increment)
    return {"status": "success"}

@app.get("/api/matches")
async def api_get_matches():
    return await get_all_matches()

@app.post("/api/matches/add", status_code=status.HTTP_201_CREATED)
async def api_create_match(m: MatchCreate):
    new_id = await create_match(m.home_team_id, m.away_team_id, m.date)
    return {"status": "success", "id": new_id}

@app.post("/api/matches/event")
async def api_add_event(e: EventAdd):
    try:
        await add_match_event(e.match_id, e.player_id, e.event_type, e.minute)
        return {"status": "success"}
    except Exception as err:
        raise HTTPException(status_code=400, detail=str(err))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")