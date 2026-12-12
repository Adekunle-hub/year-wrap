from pydantic import BaseModel


class StatisticOut(BaseModel):
    statistic_key: str
    statistic_value: dict
    source_scope: str
    denominator: int | None
    applicable: bool

    model_config = {"from_attributes": True}


class StatisticsResponse(BaseModel):
    session_id: str
    statistics: list[StatisticOut]
