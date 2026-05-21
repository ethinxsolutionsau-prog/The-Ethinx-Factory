from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any, Literal
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
import os
import logging
from pathlib import Path
import uuid
import asyncio
import httpx
from cryptography.fernet import Fernet

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Encryption for API keys
ENCRYPTION_KEY = os.environ.get('ENCRYPTION_KEY', Fernet.generate_key().decode())
fernet = Fernet(ENCRYPTION_KEY.encode())

# Create the main app
app = FastAPI(title="ETHINX API")

# Create API router
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============================================================================
# MODELS
# ============================================================================

# User Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordReset(BaseModel):
    token: str
    new_password: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None

# Workflow Models
class WorkflowStep(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: Literal["ai", "http", "log", "transform"]
    config: Dict[str, Any] = Field(default_factory=dict)
    order: int

class WorkflowCreate(BaseModel):
    name: str
    description: str = ""
    tags: List[str] = Field(default_factory=list)
    steps: List[WorkflowStep] = Field(default_factory=list)

class WorkflowUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    tags: Optional[List[str]] = None
    steps: Optional[List[WorkflowStep]] = None
    status: Optional[Literal["active", "inactive"]] = None

class WorkflowResponse(BaseModel):
    id: str
    user_id: str
    name: str
    description: str
    tags: List[str]
    steps: List[WorkflowStep]
    status: str
    created_at: datetime
    updated_at: datetime
    last_run: Optional[datetime] = None
    last_run_status: Optional[str] = None

# Run Models
class StepLog(BaseModel):
    step_id: str
    step_name: str
    step_type: str
    status: Literal["pending", "running", "success", "failed"]
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    input: Optional[Dict[str, Any]] = None
    output: Optional[Any] = None
    error: Optional[str] = None

class RunCreate(BaseModel):
    workflow_id: str

class RunResponse(BaseModel):
    id: str
    workflow_id: str
    workflow_name: str
    user_id: str
    status: Literal["queued", "running", "success", "failed"]
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration: Optional[float] = None
    steps_log: List[StepLog]
    error: Optional[str] = None

# Settings Models
class APIKeysUpdate(BaseModel):
    openai_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    other_keys: Optional[Dict[str, str]] = None

class SettingsResponse(BaseModel):
    id: str
    user_id: str
    api_keys: Dict[str, Any]  # Masked values (can be nested dicts for integrations)
    preferences: Dict[str, Any]

class PreferencesUpdate(BaseModel):
    timezone: Optional[str] = None
    notifications_enabled: Optional[bool] = None
    theme: Optional[str] = None

# Activity Log Model
class ActivityLogResponse(BaseModel):
    id: str
    user_id: str
    action: str
    entity_type: str
    entity_id: str
    timestamp: datetime
    details: Dict[str, Any]

# Dashboard Models
class DashboardStats(BaseModel):
    workflows_total: int
    workflows_active: int
    workflows_running: int
    workflows_failed: int
    runs_total: int
    runs_today: int
    runs_success_rate: float

class DashboardResponse(BaseModel):
    stats: DashboardStats
    recent_runs: List[RunResponse]
    recent_activity: List[ActivityLogResponse]
    alerts: List[Dict[str, Any]]

# Prompt Template Models
class PromptVariable(BaseModel):
    name: str
    type: str = "string"  # string, number, boolean
    required: bool = True
    default: Optional[str] = None

class PromptTemplateCreate(BaseModel):
    name: str
    category: str = "general"
    description: str = ""
    template: str
    variables: List[PromptVariable] = Field(default_factory=list)

class PromptTemplateUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    template: Optional[str] = None
    variables: Optional[List[PromptVariable]] = None

class PromptTemplateResponse(BaseModel):
    id: str
    user_id: str
    name: str
    category: str
    description: str
    template: str
    variables: List[PromptVariable]
    created_at: datetime
    updated_at: datetime

# Integration Models
class N8nConfig(BaseModel):
    base_url: str
    auth_type: Literal["basic", "api_key"] = "api_key"
    token: str

class SupabaseConfig(BaseModel):
    url: str
    service_key: str

class StripeConfig(BaseModel):
    secret_key: str

class IntegrationsUpdate(BaseModel):
    n8n: Optional[N8nConfig] = None
    supabase: Optional[SupabaseConfig] = None
    stripe: Optional[StripeConfig] = None

class IntegrationTestRequest(BaseModel):
    type: Literal["n8n", "supabase", "stripe"]

class IntegrationTestResponse(BaseModel):
    success: bool
    message: str

# ============================================================================
# AUTHENTICATION HELPERS
# ============================================================================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Could not validate credentials")

def encrypt_value(value: str) -> str:
    return fernet.encrypt(value.encode()).decode()

def decrypt_value(encrypted_value: str) -> str:
    return fernet.decrypt(encrypted_value.encode()).decode()

# Sensitive keys that should be masked
SENSITIVE_KEYS = {"token", "service_key", "secret_key", "api_key", "password", "key"}

def mask_api_key(value, key_name=None):
    """Recursively mask sensitive values in nested structures"""
    if value is None:
        return None

    # Handle dictionaries recursively
    if isinstance(value, dict):
        return {k: mask_api_key(v, k) for k, v in value.items()}

    # Handle lists recursively
    if isinstance(value, list):
        return [mask_api_key(v, key_name) for v in value]

    # Mask string values if the key name is sensitive
    if isinstance(value, str):
        if key_name and key_name.lower() in SENSITIVE_KEYS:
            if len(value) <= 8:
                return "********"
            return value[:4] + "****" + value[-4:]
        return value

    # Return other types as-is
    return value

# ============================================================================
# ACTIVITY LOGGING
# ============================================================================

async def log_activity(user_id: str, action: str, entity_type: str, entity_id: str, details: dict = None):
    activity = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "timestamp": datetime.now(timezone.utc),
        "details": details or {}
    }
    await db.activity_logs.insert_one(activity)

# ============================================================================
# AUTHENTICATION ROUTES
# ============================================================================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "name": user_data.name,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.users.insert_one(user)
    
    # Create default settings
    settings = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "api_keys": {},
        "preferences": {
            "timezone": "UTC",
            "notifications_enabled": True,
            "theme": "dark"
        }
    }
    await db.settings.insert_one(settings)
    
    # Log activity
    await log_activity(user_id, "user_registered", "user", user_id)
    
    # Generate token
    access_token = create_access_token({"sub": user_id})
    
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        created_at=user["created_at"]
    )
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token({"sub": user["id"]})
    
    await log_activity(user["id"], "user_login", "user", user["id"])
    
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        created_at=user["created_at"]
    )
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(**current_user)

@api_router.post("/auth/password-reset-request")
async def request_password_reset(request: PasswordResetRequest):
    user = await db.users.find_one({"email": request.email})
    if not user:
        # Return success even if user doesn't exist (security best practice)
        return {"message": "If the email exists, a reset link has been sent"}
    
    # Generate reset token
    reset_token = str(uuid.uuid4())
    await db.password_resets.insert_one({
        "token": reset_token,
        "user_id": user["id"],
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=1)
    })
    
    # TODO: Send email with reset link
    logger.info(f"Password reset token for {request.email}: {reset_token}")
    
    return {"message": "If the email exists, a reset link has been sent"}

@api_router.post("/auth/password-reset")
async def reset_password(reset_data: PasswordReset):
    reset_doc = await db.password_resets.find_one({"token": reset_data.token})
    if not reset_doc:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    if reset_doc["expires_at"] < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token has expired")
    
    # Update password
    new_hash = hash_password(reset_data.new_password)
    await db.users.update_one(
        {"id": reset_doc["user_id"]},
        {"$set": {"password_hash": new_hash}}
    )
    
    # Delete used token
    await db.password_resets.delete_one({"token": reset_data.token})
    
    await log_activity(reset_doc["user_id"], "password_reset", "user", reset_doc["user_id"])
    
    return {"message": "Password successfully reset"}

# ============================================================================
# PROFILE ROUTES
# ============================================================================

@api_router.put("/profile", response_model=UserResponse)
async def update_profile(update_data: ProfileUpdate, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    update_fields = {}
    
    if update_data.name:
        update_fields["name"] = update_data.name
    
    if update_data.email:
        # Check if email is already taken
        existing = await db.users.find_one({"email": update_data.email, "id": {"$ne": user_id}})
        if existing:
            raise HTTPException(status_code=400, detail="Email already in use")
        update_fields["email"] = update_data.email
    
    if update_data.new_password:
        if not update_data.current_password:
            raise HTTPException(status_code=400, detail="Current password required to set new password")
        
        user = await db.users.find_one({"id": user_id})
        if not verify_password(update_data.current_password, user["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        
        update_fields["password_hash"] = hash_password(update_data.new_password)
    
    if update_fields:
        await db.users.update_one({"id": user_id}, {"$set": update_fields})
        await log_activity(user_id, "profile_updated", "user", user_id)
    
    updated_user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    return UserResponse(**updated_user)

# ============================================================================
# WORKFLOW ROUTES
# ============================================================================

@api_router.post("/workflows", response_model=WorkflowResponse)
async def create_workflow(workflow_data: WorkflowCreate, current_user: dict = Depends(get_current_user)):
    workflow = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "name": workflow_data.name,
        "description": workflow_data.description,
        "tags": workflow_data.tags,
        "steps": [step.model_dump() for step in workflow_data.steps],
        "status": "active",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
        "last_run": None,
        "last_run_status": None
    }
    
    await db.workflows.insert_one(workflow)
    await log_activity(current_user["id"], "workflow_created", "workflow", workflow["id"], 
                       {"workflow_name": workflow["name"]})
    
    return WorkflowResponse(**workflow)

@api_router.get("/workflows", response_model=List[WorkflowResponse])
async def list_workflows(current_user: dict = Depends(get_current_user)):
    workflows = await db.workflows.find(
        {"user_id": current_user["id"]},
        {"_id": 0}
    ).sort("updated_at", -1).to_list(1000)
    
    return [WorkflowResponse(**w) for w in workflows]

@api_router.get("/workflows/{workflow_id}", response_model=WorkflowResponse)
async def get_workflow(workflow_id: str, current_user: dict = Depends(get_current_user)):
    workflow = await db.workflows.find_one(
        {"id": workflow_id, "user_id": current_user["id"]},
        {"_id": 0}
    )
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    return WorkflowResponse(**workflow)

@api_router.put("/workflows/{workflow_id}", response_model=WorkflowResponse)
async def update_workflow(
    workflow_id: str,
    update_data: WorkflowUpdate,
    current_user: dict = Depends(get_current_user)
):
    workflow = await db.workflows.find_one({"id": workflow_id, "user_id": current_user["id"]})
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    update_fields = {"updated_at": datetime.now(timezone.utc)}
    
    if update_data.name is not None:
        update_fields["name"] = update_data.name
    if update_data.description is not None:
        update_fields["description"] = update_data.description
    if update_data.tags is not None:
        update_fields["tags"] = update_data.tags
    if update_data.steps is not None:
        update_fields["steps"] = [step.model_dump() for step in update_data.steps]
    if update_data.status is not None:
        update_fields["status"] = update_data.status
    
    await db.workflows.update_one({"id": workflow_id}, {"$set": update_fields})
    await log_activity(current_user["id"], "workflow_updated", "workflow", workflow_id)
    
    updated_workflow = await db.workflows.find_one({"id": workflow_id}, {"_id": 0})
    return WorkflowResponse(**updated_workflow)

@api_router.delete("/workflows/{workflow_id}")
async def delete_workflow(workflow_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.workflows.delete_one({"id": workflow_id, "user_id": current_user["id"]})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    await log_activity(current_user["id"], "workflow_deleted", "workflow", workflow_id)
    
    return {"message": "Workflow deleted successfully"}

# ============================================================================
# WORKFLOW EXECUTION ENGINE
# ============================================================================

async def execute_ai_step(step: dict, context: dict, api_keys: dict, user_id: str) -> dict:
    """Execute an AI step using OpenAI or other providers"""
    config = step.get("config", {})
    mode = config.get("mode", "raw")  # "template" or "raw"
    model = config.get("model", "gpt-4o")
    
    # Determine the prompt based on mode
    if mode == "template":
        # Load template from database
        template_id = config.get("template_id")
        if not template_id:
            raise Exception("Template mode requires template_id")
        
        template = await db.prompt_templates.find_one({
            "id": template_id,
            "user_id": user_id
        })
        
        if not template:
            raise Exception(f"Prompt template {template_id} not found")
        
        # Get the template text
        prompt = template["template"]
        
        # Get variables from config
        template_variables = config.get("variables", {})
        
        # Validate required variables
        for var in template.get("variables", []):
            if var.get("required") and var["name"] not in template_variables:
                raise Exception(f"Required variable '{var['name']}' not provided")
        
        # Replace template variables
        for var_name, var_value in template_variables.items():
            prompt = prompt.replace(f"{{{{{var_name}}}}}", str(var_value))
        
        # Also replace context variables
        for key, value in context.items():
            prompt = prompt.replace(f"{{{key}}}", str(value))
    else:
        # Raw mode - use prompt directly
        prompt = config.get("prompt", "")
        
        # Replace variables in prompt
        for key, value in context.items():
            prompt = prompt.replace(f"{{{key}}}", str(value))
    
    # Get API key
    api_key = api_keys.get("openai_api_key")
    if not api_key:
        raise Exception("OpenAI API key not configured")
    
    try:
        # Call OpenAI API
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {decrypt_value(api_key)}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": config.get("max_tokens", 1000)
                },
                timeout=60.0
            )
            response.raise_for_status()
            result = response.json()
            return {
                "output": result["choices"][0]["message"]["content"],
                "usage": result.get("usage", {}),
                "prompt_used": prompt  # Include the final prompt for debugging
            }
    except Exception as e:
        raise Exception(f"AI step failed: {str(e)}")

async def execute_http_step(step: dict, context: dict, api_keys: dict = None) -> dict:
    """Execute an HTTP request step with optional integration support"""
    config = step.get("config", {})
    connection = config.get("connection", "custom")  # custom, n8n, supabase, stripe
    method = config.get("method", "GET").upper()
    url = config.get("url", "")
    headers = config.get("headers", {})
    body = config.get("body", {})
    
    # Apply connection-specific configurations
    if api_keys and connection != "custom":
        if connection == "n8n":
            n8n_config = api_keys.get("n8n")
            if n8n_config:
                # Use n8n base URL if URL is relative
                if url and not url.startswith("http"):
                    url = f"{n8n_config['base_url']}{url}"
                # Add n8n authentication
                if n8n_config["auth_type"] == "api_key":
                    headers["X-N8N-API-KEY"] = decrypt_value(n8n_config["token"])
        
        elif connection == "supabase":
            supabase_config = api_keys.get("supabase")
            if supabase_config:
                # Use Supabase base URL if URL is relative
                if url and not url.startswith("http"):
                    url = f"{supabase_config['url']}/rest/v1{url}"
                # Add Supabase authentication
                service_key = decrypt_value(supabase_config["service_key"])
                headers["apikey"] = service_key
                headers["Authorization"] = f"Bearer {service_key}"
        
        elif connection == "stripe":
            stripe_config = api_keys.get("stripe")
            if stripe_config:
                # Stripe API base URL
                if url and not url.startswith("http"):
                    url = f"https://api.stripe.com/v1{url}"
                # Add Stripe authentication
                headers["Authorization"] = f"Bearer {decrypt_value(stripe_config['secret_key'])}"
    
    # Replace variables in URL and body
    for key, value in context.items():
        url = url.replace(f"{{{key}}}", str(value))
        if isinstance(body, str):
            body = body.replace(f"{{{key}}}", str(value))
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.request(
                method=method,
                url=url,
                headers=headers,
                json=body if method in ["POST", "PUT", "PATCH"] else None,
                timeout=30.0
            )
            return {
                "status_code": response.status_code,
                "output": response.text,
                "headers": dict(response.headers)
            }
    except Exception as e:
        raise Exception(f"HTTP step failed: {str(e)}")

async def execute_log_step(step: dict, context: dict) -> dict:
    """Execute a logging step"""
    config = step.get("config", {})
    message = config.get("message", "")
    
    # Replace variables in message
    for key, value in context.items():
        message = message.replace(f"{{{key}}}", str(value))
    
    logger.info(f"Workflow log: {message}")
    return {"output": message}

async def execute_transform_step(step: dict, context: dict) -> dict:
    """Execute a data transformation step"""
    config = step.get("config", {})
    transformation = config.get("transformation", "")
    
    # Simple transformations for now
    # In production, this could use a safe eval or expression engine
    result = {}
    for key, value in context.items():
        result[key] = value
    
    return {"output": result}

async def execute_workflow(workflow_id: str, user_id: str, run_id: str):
    """Execute a workflow asynchronously"""
    
    try:
        # Get workflow
        workflow = await db.workflows.find_one({"id": workflow_id, "user_id": user_id})
        if not workflow:
            raise Exception("Workflow not found")
        
        # Get user settings for API keys
        settings = await db.settings.find_one({"user_id": user_id})
        api_keys = settings.get("api_keys", {}) if settings else {}
        
        # Update run to running status
        await db.runs.update_one(
            {"id": run_id},
            {"$set": {
                "status": "running",
                "start_time": datetime.now(timezone.utc)
            }}
        )
        
        # Execute steps
        context = {}
        steps_log = []
        
        for step in workflow["steps"]:
            step_log = {
                "step_id": step["id"],
                "step_name": step["name"],
                "step_type": step["type"],
                "status": "running",
                "start_time": datetime.now(timezone.utc),
                "end_time": None,
                "input": context.copy(),
                "output": None,
                "error": None
            }
            
            try:
                # Execute step based on type
                if step["type"] == "ai":
                    result = await execute_ai_step(step, context, api_keys, user_id)
                elif step["type"] == "http":
                    result = await execute_http_step(step, context, api_keys)
                elif step["type"] == "log":
                    result = await execute_log_step(step, context)
                elif step["type"] == "transform":
                    result = await execute_transform_step(step, context)
                else:
                    raise Exception(f"Unknown step type: {step['type']}")
                
                step_log["status"] = "success"
                step_log["output"] = result
                step_log["end_time"] = datetime.now(timezone.utc)
                
                # Update context with step output
                context[f"step_{step['order']}_output"] = result.get("output")
                
            except Exception as e:
                step_log["status"] = "failed"
                step_log["error"] = str(e)
                step_log["end_time"] = datetime.now(timezone.utc)
                
                # Mark run as failed and stop execution
                # Get the run to fetch start_time
                run_doc = await db.runs.find_one({"id": run_id})
                end_time = datetime.now(timezone.utc)
                start_time = run_doc.get("start_time")
                
                # Handle timezone-aware/naive datetime conversion
                if start_time:
                    if isinstance(start_time, str):
                        start_time = datetime.fromisoformat(start_time)
                    if start_time.tzinfo is None:
                        start_time = start_time.replace(tzinfo=timezone.utc)
                    duration = (end_time - start_time).total_seconds()
                else:
                    duration = 0
                
                await db.runs.update_one(
                    {"id": run_id},
                    {"$set": {
                        "status": "failed",
                        "end_time": end_time,
                        "duration": duration,
                        "steps_log": steps_log + [step_log],
                        "error": f"Step '{step['name']}' failed: {str(e)}"
                    }}
                )
                
                await db.workflows.update_one(
                    {"id": workflow_id},
                    {"$set": {
                        "last_run": end_time,
                        "last_run_status": "failed"
                    }}
                )
                
                await log_activity(user_id, "workflow_run_failed", "run", run_id,
                                 {"workflow_id": workflow_id, "error": str(e)})
                
                return
            
            steps_log.append(step_log)
            
            # Update run with current progress
            await db.runs.update_one(
                {"id": run_id},
                {"$set": {"steps_log": steps_log}}
            )
        
        # Mark run as successful
        # Get the run to fetch start_time
        run_doc = await db.runs.find_one({"id": run_id})
        end_time = datetime.now(timezone.utc)
        start_time = run_doc.get("start_time")
        
        # Handle timezone-aware/naive datetime conversion
        if start_time:
            if isinstance(start_time, str):
                start_time = datetime.fromisoformat(start_time)
            if start_time.tzinfo is None:
                start_time = start_time.replace(tzinfo=timezone.utc)
            duration = (end_time - start_time).total_seconds()
        else:
            duration = 0
        
        await db.runs.update_one(
            {"id": run_id},
            {"$set": {
                "status": "success",
                "end_time": end_time,
                "duration": duration,
                "steps_log": steps_log
            }}
        )
        
        await db.workflows.update_one(
            {"id": workflow_id},
            {"$set": {
                "last_run": end_time,
                "last_run_status": "success"
            }}
        )
        
        await log_activity(user_id, "workflow_run_completed", "run", run_id,
                         {"workflow_id": workflow_id, "duration": duration})
        
    except Exception as e:
        logger.error(f"Workflow execution failed: {str(e)}")
        await db.runs.update_one(
            {"id": run_id},
            {"$set": {
                "status": "failed",
                "error": str(e),
                "end_time": datetime.now(timezone.utc)
            }}
        )

# ============================================================================
# RUN ROUTES
# ============================================================================

@api_router.post("/runs", response_model=RunResponse)
async def create_run(run_data: RunCreate, current_user: dict = Depends(get_current_user)):
    workflow = await db.workflows.find_one({
        "id": run_data.workflow_id,
        "user_id": current_user["id"]
    })
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    if workflow["status"] != "active":
        raise HTTPException(status_code=400, detail="Workflow is not active")
    
    # Create initial run document
    run_id = str(uuid.uuid4())
    run = {
        "id": run_id,
        "workflow_id": workflow["id"],
        "workflow_name": workflow["name"],
        "user_id": current_user["id"],
        "status": "queued",
        "start_time": None,
        "end_time": None,
        "duration": None,
        "steps_log": [],
        "error": None
    }
    
    await db.runs.insert_one(run)
    await log_activity(current_user["id"], "workflow_run_started", "run", run_id,
                      {"workflow_id": workflow["id"]})
    
    # Execute workflow asynchronously
    asyncio.create_task(execute_workflow(workflow["id"], current_user["id"], run_id))
    
    return RunResponse(**run)

@api_router.get("/runs", response_model=List[RunResponse])
async def list_runs(
    workflow_id: Optional[str] = None,
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user["id"]}
    if workflow_id:
        query["workflow_id"] = workflow_id
    
    runs = await db.runs.find(query, {"_id": 0}).sort("start_time", -1).limit(limit).to_list(limit)
    
    return [RunResponse(**r) for r in runs]

@api_router.get("/runs/{run_id}", response_model=RunResponse)
async def get_run(run_id: str, current_user: dict = Depends(get_current_user)):
    run = await db.runs.find_one({"id": run_id, "user_id": current_user["id"]}, {"_id": 0})
    
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    
    return RunResponse(**run)

# ============================================================================
# SETTINGS ROUTES
# ============================================================================

@api_router.get("/settings", response_model=SettingsResponse)
async def get_settings(current_user: dict = Depends(get_current_user)):
    settings = await db.settings.find_one({"user_id": current_user["id"]}, {"_id": 0})
    
    if not settings:
        # Create default settings
        settings = {
            "id": str(uuid.uuid4()),
            "user_id": current_user["id"],
            "api_keys": {},
            "preferences": {
                "timezone": "UTC",
                "notifications_enabled": True,
                "theme": "dark"
            }
        }
        await db.settings.insert_one(settings)
    
    # Recursively mask all sensitive API keys
    masked_keys = mask_api_key(settings.get("api_keys", {}))
    
    return SettingsResponse(
        id=settings["id"],
        user_id=settings["user_id"],
        api_keys=masked_keys,
        preferences=settings.get("preferences", {})
    )

@api_router.put("/settings/api-keys")
async def update_api_keys(keys_data: APIKeysUpdate, current_user: dict = Depends(get_current_user)):
    settings = await db.settings.find_one({"user_id": current_user["id"]})
    
    if not settings:
        raise HTTPException(status_code=404, detail="Settings not found")
    
    current_keys = settings.get("api_keys", {})
    
    # Update keys (encrypt them)
    if keys_data.openai_api_key:
        current_keys["openai_api_key"] = encrypt_value(keys_data.openai_api_key)
    if keys_data.anthropic_api_key:
        current_keys["anthropic_api_key"] = encrypt_value(keys_data.anthropic_api_key)
    if keys_data.other_keys:
        for key, value in keys_data.other_keys.items():
            current_keys[key] = encrypt_value(value)
    
    await db.settings.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"api_keys": current_keys}}
    )
    
    await log_activity(current_user["id"], "api_keys_updated", "settings", settings["id"])
    
    return {"message": "API keys updated successfully"}

@api_router.put("/settings/preferences")
async def update_preferences(prefs_data: PreferencesUpdate, current_user: dict = Depends(get_current_user)):
    settings = await db.settings.find_one({"user_id": current_user["id"]})
    
    if not settings:
        raise HTTPException(status_code=404, detail="Settings not found")
    
    current_prefs = settings.get("preferences", {})
    
    if prefs_data.timezone:
        current_prefs["timezone"] = prefs_data.timezone
    if prefs_data.notifications_enabled is not None:
        current_prefs["notifications_enabled"] = prefs_data.notifications_enabled
    if prefs_data.theme:
        current_prefs["theme"] = prefs_data.theme
    
    await db.settings.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"preferences": current_prefs}}
    )
    
    await log_activity(current_user["id"], "preferences_updated", "settings", settings["id"])
    
    return {"message": "Preferences updated successfully"}

@api_router.put("/settings/integrations")
async def update_integrations(integrations_data: IntegrationsUpdate, current_user: dict = Depends(get_current_user)):
    """Update external integration configurations"""
    settings = await db.settings.find_one({"user_id": current_user["id"]})
    
    if not settings:
        raise HTTPException(status_code=404, detail="Settings not found")
    
    current_keys = settings.get("api_keys", {})
    
    # Update n8n configuration
    if integrations_data.n8n:
        current_keys["n8n"] = {
            "base_url": integrations_data.n8n.base_url,
            "auth_type": integrations_data.n8n.auth_type,
            "token": encrypt_value(integrations_data.n8n.token)
        }
    
    # Update Supabase configuration
    if integrations_data.supabase:
        current_keys["supabase"] = {
            "url": integrations_data.supabase.url,
            "service_key": encrypt_value(integrations_data.supabase.service_key)
        }
    
    # Update Stripe configuration
    if integrations_data.stripe:
        current_keys["stripe"] = {
            "secret_key": encrypt_value(integrations_data.stripe.secret_key)
        }
    
    await db.settings.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"api_keys": current_keys}}
    )
    
    await log_activity(current_user["id"], "integrations_updated", "settings", settings["id"])
    
    return {"message": "Integrations updated successfully"}

@api_router.post("/integrations/test", response_model=IntegrationTestResponse)
async def test_integration(test_request: IntegrationTestRequest, current_user: dict = Depends(get_current_user)):
    """Test an external integration connection"""
    settings = await db.settings.find_one({"user_id": current_user["id"]})
    
    if not settings or not settings.get("api_keys"):
        return IntegrationTestResponse(
            success=False,
            message="No integration configured"
        )
    
    api_keys = settings.get("api_keys", {})
    integration_type = test_request.type
    
    try:
        if integration_type == "n8n":
            n8n_config = api_keys.get("n8n")
            if not n8n_config:
                return IntegrationTestResponse(success=False, message="n8n not configured")
            
            # Test n8n connection by calling the health endpoint
            async with httpx.AsyncClient() as client:
                headers = {}
                if n8n_config["auth_type"] == "api_key":
                    headers["X-N8N-API-KEY"] = decrypt_value(n8n_config["token"])
                
                response = await client.get(
                    f"{n8n_config['base_url']}/healthz",
                    headers=headers,
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    return IntegrationTestResponse(
                        success=True,
                        message="n8n connection successful"
                    )
                else:
                    return IntegrationTestResponse(
                        success=False,
                        message=f"n8n returned status {response.status_code}"
                    )
        
        elif integration_type == "supabase":
            supabase_config = api_keys.get("supabase")
            if not supabase_config:
                return IntegrationTestResponse(success=False, message="Supabase not configured")
            
            # Test Supabase by calling the REST API health endpoint
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{supabase_config['url']}/rest/v1/",
                    headers={
                        "apikey": decrypt_value(supabase_config["service_key"]),
                        "Authorization": f"Bearer {decrypt_value(supabase_config['service_key'])}"
                    },
                    timeout=10.0
                )
                
                if response.status_code in [200, 404]:  # 404 is OK for root endpoint
                    return IntegrationTestResponse(
                        success=True,
                        message="Supabase connection successful"
                    )
                else:
                    return IntegrationTestResponse(
                        success=False,
                        message=f"Supabase returned status {response.status_code}"
                    )
        
        elif integration_type == "stripe":
            stripe_config = api_keys.get("stripe")
            if not stripe_config:
                return IntegrationTestResponse(success=False, message="Stripe not configured")
            
            # Test Stripe by calling the balance endpoint
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    "https://api.stripe.com/v1/balance",
                    headers={
                        "Authorization": f"Bearer {decrypt_value(stripe_config['secret_key'])}"
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    return IntegrationTestResponse(
                        success=True,
                        message="Stripe connection successful"
                    )
                else:
                    return IntegrationTestResponse(
                        success=False,
                        message=f"Stripe returned status {response.status_code}"
                    )
        
        else:
            return IntegrationTestResponse(
                success=False,
                message=f"Unknown integration type: {integration_type}"
            )
    
    except Exception as e:
        return IntegrationTestResponse(
            success=False,
            message=f"Connection failed: {str(e)}"
        )

# ============================================================================
# PROMPT TEMPLATE ROUTES
# ============================================================================

@api_router.get("/prompt-templates", response_model=List[PromptTemplateResponse])
async def list_prompt_templates(current_user: dict = Depends(get_current_user)):
    """List all prompt templates for the current user"""
    templates = await db.prompt_templates.find(
        {"user_id": current_user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    return [PromptTemplateResponse(**t) for t in templates]

@api_router.post("/prompt-templates", response_model=PromptTemplateResponse)
async def create_prompt_template(
    template_data: PromptTemplateCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new prompt template"""
    template = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "name": template_data.name,
        "category": template_data.category,
        "description": template_data.description,
        "template": template_data.template,
        "variables": [v.model_dump() for v in template_data.variables],
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.prompt_templates.insert_one(template)
    await log_activity(
        current_user["id"],
        "prompt_template_created",
        "prompt_template",
        template["id"],
        {"template_name": template["name"]}
    )
    
    return PromptTemplateResponse(**template)

@api_router.get("/prompt-templates/{template_id}", response_model=PromptTemplateResponse)
async def get_prompt_template(template_id: str, current_user: dict = Depends(get_current_user)):
    """Get a specific prompt template"""
    template = await db.prompt_templates.find_one(
        {"id": template_id, "user_id": current_user["id"]},
        {"_id": 0}
    )
    
    if not template:
        raise HTTPException(status_code=404, detail="Prompt template not found")
    
    return PromptTemplateResponse(**template)

@api_router.put("/prompt-templates/{template_id}", response_model=PromptTemplateResponse)
async def update_prompt_template(
    template_id: str,
    update_data: PromptTemplateUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update a prompt template"""
    template = await db.prompt_templates.find_one(
        {"id": template_id, "user_id": current_user["id"]}
    )
    
    if not template:
        raise HTTPException(status_code=404, detail="Prompt template not found")
    
    update_fields = {"updated_at": datetime.now(timezone.utc)}
    
    if update_data.name is not None:
        update_fields["name"] = update_data.name
    if update_data.category is not None:
        update_fields["category"] = update_data.category
    if update_data.description is not None:
        update_fields["description"] = update_data.description
    if update_data.template is not None:
        update_fields["template"] = update_data.template
    if update_data.variables is not None:
        update_fields["variables"] = [v.model_dump() for v in update_data.variables]
    
    await db.prompt_templates.update_one(
        {"id": template_id},
        {"$set": update_fields}
    )
    
    await log_activity(
        current_user["id"],
        "prompt_template_updated",
        "prompt_template",
        template_id
    )
    
    updated_template = await db.prompt_templates.find_one(
        {"id": template_id},
        {"_id": 0}
    )
    
    return PromptTemplateResponse(**updated_template)

@api_router.delete("/prompt-templates/{template_id}")
async def delete_prompt_template(template_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a prompt template"""
    result = await db.prompt_templates.delete_one(
        {"id": template_id, "user_id": current_user["id"]}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Prompt template not found")
    
    await log_activity(
        current_user["id"],
        "prompt_template_deleted",
        "prompt_template",
        template_id
    )
    
    return {"message": "Prompt template deleted successfully"}

# ============================================================================
# DASHBOARD ROUTES
# ============================================================================

@api_router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    
    try:
        # Get workflow stats
        workflows = await db.workflows.find({"user_id": user_id}).to_list(1000)
        workflows_total = len(workflows)
        workflows_active = len([w for w in workflows if w.get("status") == "active"])
        
        # Get running workflows
        running_runs = await db.runs.find({"user_id": user_id, "status": "running"}).to_list(100)
        workflows_running = len(set(r["workflow_id"] for r in running_runs))
        
        # Get failed workflows (workflows with last run failed)
        workflows_failed = len([w for w in workflows if w.get("last_run_status") == "failed"])
        
        # Get run stats
        runs = await db.runs.find({"user_id": user_id}).to_list(1000)
        runs_total = len(runs)
        
        # Runs today
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        runs_today = len([r for r in runs if r.get("start_time") and isinstance(r["start_time"], datetime) and r["start_time"] >= today_start])
        
        # Success rate
        completed_runs = [r for r in runs if r.get("status") in ["success", "failed"]]
        success_runs = len([r for r in completed_runs if r.get("status") == "success"])
        runs_success_rate = (success_runs / len(completed_runs) * 100) if completed_runs else 0
        
        stats = DashboardStats(
            workflows_total=workflows_total,
            workflows_active=workflows_active,
            workflows_running=workflows_running,
            workflows_failed=workflows_failed,
            runs_total=runs_total,
            runs_today=runs_today,
            runs_success_rate=round(runs_success_rate, 1)
        )
        
        # Get recent runs
        recent_runs = await db.runs.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("start_time", -1).limit(10).to_list(10)
        
        # Get recent activity  
        recent_activity = await db.activity_logs.find(
            {"user_id": user_id},
            {"_id": 0}
        ).sort("timestamp", -1).limit(20).to_list(20)
        
        # Get alerts (failed runs in last 24 hours)
        day_ago = datetime.now(timezone.utc) - timedelta(days=1)
        failed_runs = await db.runs.find({
            "user_id": user_id,
            "status": "failed",
            "start_time": {"$gte": day_ago}
        }).to_list(100)
        
        alerts = [
            {
                "type": "error",
                "message": f"Workflow '{r['workflow_name']}' failed",
                "timestamp": r.get("end_time", r.get("start_time")),
                "entity_id": r["id"]
            }
            for r in failed_runs if r.get("start_time")
        ]
        
        return DashboardResponse(
            stats=stats,
            recent_runs=[RunResponse(**r) for r in recent_runs],
            recent_activity=[ActivityLogResponse(**a) for a in recent_activity],
            alerts=alerts
        )
    except Exception as e:
        logger.error(f"Dashboard error: {str(e)}")
        # Return empty dashboard on error
        return DashboardResponse(
            stats=DashboardStats(
                workflows_total=0,
                workflows_active=0,
                workflows_running=0,
                workflows_failed=0,
                runs_total=0,
                runs_today=0,
                runs_success_rate=0.0
            ),
            recent_runs=[],
            recent_activity=[],
            alerts=[]
        )
    
# ============================================================================
# HEALTH CHECK
# ============================================================================

@api_router.get("/health")
async def health_check():
    try:
        # Check database connection
        await db.command("ping")
        return {
            "status": "healthy",
            "database": "connected",
            "timestamp": datetime.now(timezone.utc)
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(e),
            "timestamp": datetime.now(timezone.utc)
        }

# ============================================================================
# APP SETUP
# ============================================================================

# Include router
app.include_router(api_router)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
