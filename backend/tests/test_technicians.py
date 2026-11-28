"""
Tests completos y corregidos para endpoints de técnicos
Usando dependency_overrides de FastAPI
"""
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from datetime import datetime
from decimal import Decimal
from app.api.technicians import router
from app.core.auth_utils import create_access_token
from app.core.security import get_current_user
from app.services.technician_service import technician_service


@pytest.fixture(autouse=True)
def _allow_mock_jwt_users(monkeypatch):
    """Permite usar UUIDs ficticios en role_checker de unit tests manteniendo la validación real para otros IDs."""
    from types import SimpleNamespace
    from app.core import security as sec

    real_ensure = sec._ensure_user_active
    mock_roles = {
        "11111111-1111-1111-1111-111111111111": "technician",
        "22222222-2222-2222-2222-222222222222": "client",
        "33333333-3333-3333-3333-333333333333": "admin",
    }

    def _fake_ensure(session, user_id):
        role = mock_roles.get(str(user_id))
        if role:
            return SimpleNamespace(id=str(user_id), role=role, is_active=True)
        return real_ensure(session, user_id)

    monkeypatch.setattr(sec, "_ensure_user_active", _fake_ensure)


# ============================================
# HELPERS
# ============================================

def get_token(user):
    return create_access_token(subject=str(user["id"]), extra_claims={"role": user.get("role", "client")})


def override_get_current_user(user):
    """Helper para overridear get_current_user"""
    async def _override():
        return user
    return _override


# ============================================
# FIXTURES
# ============================================

@pytest.fixture
def app():
    """Crea una app FastAPI de prueba"""
    app = FastAPI()
    app.include_router(router)
    return app


@pytest.fixture
def mock_technician_user():
    """Mock de usuario técnico autenticado"""
    return {
        "id": "11111111-1111-1111-1111-111111111111",
        "email": "tecnico@tec360.com",
        "role": "technician",
        "full_name": "Carlos Rodríguez"
    }


@pytest.fixture
def mock_client_user():
    """Mock de usuario cliente"""
    return {
        "id": "22222222-2222-2222-2222-222222222222",
        "email": "cliente@tec360.com",
        "role": "client",
        "full_name": "Juan Pérez"
    }


@pytest.fixture
def mock_admin_user():
    """Mock de usuario admin"""
    return {
        "id": "33333333-3333-3333-3333-333333333333",
        "email": "admin@tec360.com",
        "role": "admin",
        "full_name": "Admin Tec360"
    }


@pytest.fixture
def valid_technician_payload():
    """Payload válido para crear técnico"""
    return {
        "sena_certification_number": "SENA-2024-001234",
        "specializations": ["gps_installation", "alarm_installation"],
        "experience_years": 5,
        "bio": "Técnico certificado SENA",
        "current_lat": 6.2442,
        "current_lon": -75.5636,
        "service_radius_km": 25
    }


@pytest.fixture
def mock_technician_profile():
    """Mock de perfil de técnico"""
    return {
        "id": "11111111-1111-1111-1111-111111111111",
        "user_id": "11111111-1111-1111-1111-111111111111",
        "sena_certification_number": "SENA-2024-001234",
        "specializations": ["gps_installation", "alarm_installation"],
        "experience_years": 5,
        "bio": "Técnico certificado",
        "current_lat": 6.2442,
        "current_lon": -75.5636,
        "service_radius_km": 25,
        "is_available": True,
        "is_verified": True,
        "total_services": 45,
        "average_rating": Decimal("4.8"),
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat(),
        "user": {
            "id": "11111111-1111-1111-1111-111111111111",
            "email": "tecnico@tec360.com",
            "full_name": "Carlos Rodríguez",
            "phone": "+57 301 234 5678",
            "avatar_url": None,
            "city": "Medellín"
        }
    }


# ============================================
# TESTS: GET /technicians (público)
# ============================================

class TestListTechnicians:
    """Tests para listar técnicos"""
    
    def test_list_technicians_public(self, app, monkeypatch):
        """Test listar técnicos sin autenticación"""
        async def mock_list(*args, **kwargs):
            return {
                "technicians": [],
                "total": 0,
                "page": 1,
                "page_size": 10,
                "total_pages": 0
            }
        
        monkeypatch.setattr(technician_service, "list_technicians", mock_list)
        
        client = TestClient(app)
        response = client.get("/technicians")
        
        assert response.status_code == 200
        data = response.json()
        assert "technicians" in data
        assert "total" in data
    
    
    def test_list_technicians_with_filters(self, app, monkeypatch):
        """Test listar con filtros"""
        async def mock_list(*args, **kwargs):
            assert kwargs.get("specialization") == "gps_installation"
            assert kwargs.get("city") == "Medellín"
            assert kwargs.get("min_rating") == 4.5
            return {
                "technicians": [],
                "total": 0,
                "page": 1,
                "page_size": 10,
                "total_pages": 0
            }
        
        monkeypatch.setattr(technician_service, "list_technicians", mock_list)
        
        client = TestClient(app)
        response = client.get(
            "/technicians?specialization=gps_installation&city=Medellín&min_rating=4.5"
        )
        
        assert response.status_code == 200


# ============================================
# TESTS: GET /technicians/{user_id}/public
# ============================================

class TestGetPublicProfile:
    """Tests para perfil público"""
    
    def test_get_public_profile_success(
        self,
        app,
        mock_technician_profile,
        monkeypatch
    ):
        """Test obtener perfil público"""
        async def mock_get(*args, **kwargs):
            # Retornar diccionario directamente
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "get_technician_by_user_id", mock_get)
        
        client = TestClient(app)
        response = client.get("/technicians/11111111-1111-1111-1111-111111111111/public")
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "11111111-1111-1111-1111-111111111111"


# ============================================
# TESTS: POST /technicians/me/profile
# ============================================

class TestCreateTechnicianProfile:
    """Tests para crear perfil de técnico"""
    
    def test_create_profile_success(
        self,
        app,
        mock_technician_user,
        valid_technician_payload,
        mock_technician_profile,
        monkeypatch
    ):
        """Test técnico crea su perfil exitosamente"""
        # ✅ CORRECCIÓN: Usar get_current_user como clave
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_create(*args, **kwargs):
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "create_technician_profile", mock_create)
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=valid_technician_payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 201
        data = response.json()
        assert data["user_id"] == "11111111-1111-1111-1111-111111111111"
        
        app.dependency_overrides.clear()
    
    
    def test_create_profile_duplicate(
        self,
        app,
        mock_technician_user,
        valid_technician_payload,
        monkeypatch
    ):
        """Test error al crear perfil duplicado"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_create(*args, **kwargs):
            raise HTTPException(
                status_code=400,
                detail="El técnico ya tiene un perfil creado"
            )
        
        monkeypatch.setattr(technician_service, "create_technician_profile", mock_create)
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=valid_technician_payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 400
        
        app.dependency_overrides.clear()
    
    
    def test_create_profile_as_non_technician_forbidden(
        self,
        app,
        mock_client_user,
        valid_technician_payload
    ):
        """Test cliente no puede crear perfil de técnico"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_client_user)
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=valid_technician_payload,
            headers={"Authorization": f"Bearer {get_token(mock_client_user)}"}
        )
        
        assert response.status_code == 403
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: GET /technicians/me
# ============================================

class TestGetMyProfile:
    """Tests para obtener perfil propio"""
    
    def test_get_my_profile_success(
        self,
        app,
        mock_technician_user,
        mock_technician_profile,
        monkeypatch
    ):
        """Test obtener perfil propio"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_get(*args, **kwargs):
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "get_technician_by_user_id", mock_get)
        
        client = TestClient(app)
        response = client.get(
            "/technicians/me",
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "11111111-1111-1111-1111-111111111111"
        
        app.dependency_overrides.clear()
    
    
    def test_get_my_profile_not_found(
        self,
        app,
        mock_technician_user,
        monkeypatch
    ):
        """Test perfil no encontrado"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_get(*args, **kwargs):
            raise HTTPException(404, "Perfil no encontrado")
        
        monkeypatch.setattr(technician_service, "get_technician_by_user_id", mock_get)
        
        client = TestClient(app)
        response = client.get(
            "/technicians/me",
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 404
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: PATCH /technicians/me
# ============================================

class TestUpdateMyProfile:
    """Tests para actualizar perfil"""
    
    def test_update_profile_success(
        self,
        app,
        mock_technician_user,
        mock_technician_profile,
        monkeypatch
    ):
        """Test actualizar perfil exitosamente"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        updated_profile = mock_technician_profile.copy()
        updated_profile["bio"] = "Bio actualizada"
        
        async def mock_update(*args, **kwargs):
            return updated_profile
        
        monkeypatch.setattr(technician_service, "update_technician_profile", mock_update)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me",
            json={"bio": "Bio actualizada", "service_radius_km": 30},
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["bio"] == "Bio actualizada"
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: PATCH /technicians/me/location
# ============================================

class TestUpdateLocation:
    """Tests para actualizar ubicación"""
    
    def test_update_location_success(
        self,
        app,
        mock_technician_user,
        monkeypatch
    ):
        """Test actualizar ubicación exitosamente"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_update_location(*args, **kwargs):
            return {
                "message": "Ubicación actualizada correctamente",
                "latitude": 6.2500,
                "longitude": -75.5700
            }
        
        monkeypatch.setattr(technician_service, "update_location", mock_update_location)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me/location",
            json={"current_lat": 6.2500, "current_lon": -75.5700},
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert data["latitude"] == 6.2500
        
        app.dependency_overrides.clear()
    
    
    def test_update_location_invalid_coordinates(
        self,
        app,
        mock_technician_user
    ):
        """Test coordenadas inválidas"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        payload = {
            "current_lat": 100.0,  # Fuera de rango
            "current_lon": -75.5636
        }
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me/location",
            json=payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 422
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: PATCH /technicians/me/availability
# ============================================

class TestToggleAvailability:
    """Tests para cambiar disponibilidad"""
    
    def test_toggle_availability_to_false(
        self,
        app,
        mock_technician_user,
        monkeypatch
    ):
        """Test cambiar a no disponible"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_toggle(*args, **kwargs):
            return {
                "message": "Ahora estás no disponible para nuevos servicios",
                "is_available": False
            }
        
        monkeypatch.setattr(technician_service, "toggle_availability", mock_toggle)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me/availability",
            json={"is_available": False},
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["is_available"] is False
        
        app.dependency_overrides.clear()
    
    
    def test_toggle_availability_to_true(
        self,
        app,
        mock_technician_user,
        monkeypatch
    ):
        """Test cambiar a disponible"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_toggle(*args, **kwargs):
            return {
                "message": "Ahora estás disponible para nuevos servicios",
                "is_available": True
            }
        
        monkeypatch.setattr(technician_service, "toggle_availability", mock_toggle)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me/availability",
            json={"is_available": True},
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["is_available"] is True
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: GET /technicians/me/stats
# ============================================

class TestGetMyStats:
    """Tests para obtener estadísticas"""
    
    def test_get_stats_success(
        self,
        app,
        mock_technician_user,
        monkeypatch
    ):
        """Test obtener estadísticas exitosamente"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_stats(*args, **kwargs):
            return {
                "total_services": 50,
                "completed_services": 45,
                "in_progress_services": 2,
                "cancelled_services": 3,
                "average_rating": Decimal("4.8"),
                "total_earned": Decimal("15000000.00"),
                "services_this_month": 8,
                "services_this_week": 2
            }
        
        monkeypatch.setattr(technician_service, "get_technician_stats", mock_stats)
        
        client = TestClient(app)
        response = client.get(
            "/technicians/me/stats",
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["total_services"] == 50
        assert data["completed_services"] == 45
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: Admin endpoints
# ============================================

class TestAdminEndpoints:
    """Tests para endpoints de administrador"""
    
    def test_admin_get_technician(
        self,
        app,
        mock_admin_user,
        mock_technician_profile,
        monkeypatch
    ):
        """Test admin obtiene técnico específico"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_admin_user)
        
        async def mock_get(*args, **kwargs):
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "get_technician_by_user_id", mock_get)
        
        client = TestClient(app)
        response = client.get(
            "/technicians/11111111-1111-1111-1111-111111111111",
            headers={"Authorization": f"Bearer {get_token(mock_admin_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "11111111-1111-1111-1111-111111111111"
        
        app.dependency_overrides.clear()
    
    
    def test_admin_verify_technician(
        self,
        app,
        mock_admin_user,
        mock_technician_profile,
        monkeypatch
    ):
        """Test admin verifica técnico"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_admin_user)
        
        async def mock_update(*args, **kwargs):
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "update_technician_profile", mock_update)
        monkeypatch.setattr("app.api.courses.grant_all_required_courses", lambda session, user_id: 0)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/11111111-1111-1111-1111-111111111111/verify?verified=true",
            headers={"Authorization": f"Bearer {get_token(mock_admin_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["is_verified"] is True
        
        app.dependency_overrides.clear()
    
    
    def test_admin_delete_technician(
        self,
        app,
        mock_admin_user,
        test_tech_user
    ):
        """Test admin elimina técnico"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_admin_user)
        tech_user, _ = test_tech_user
        
        client = TestClient(app)
        response = client.delete(
            f"/technicians/{tech_user.id}",
            headers={"Authorization": f"Bearer {get_token(mock_admin_user)}"}
        )
        
        assert response.status_code == 204
        app.dependency_overrides.clear()
    
    
    def test_non_admin_cannot_verify(
        self,
        app,
        mock_technician_user
    ):
        """Test técnico no puede verificar otros técnicos"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/11111111-1111-1111-1111-111111111111/verify?verified=true",
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 403
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: Validación de datos
# ============================================

class TestTechnicianValidation:
    """Tests de validación de datos"""
    
    def test_create_profile_invalid_specialization(
        self,
        app,
        mock_technician_user
    ):
        """Test especialización inválida"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        payload = {
            "sena_certification_number": "SENA-2024-001234",
            "specializations": ["invalid_specialization"],
            "experience_years": 5
        }
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 422
        
        app.dependency_overrides.clear()
    
    
    def test_create_profile_negative_experience(
        self,
        app,
        mock_technician_user
    ):
        """Test experiencia negativa"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        payload = {
            "sena_certification_number": "SENA-2024-001234",
            "specializations": ["gps_installation"],
            "experience_years": -1
        }
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 422
        
        app.dependency_overrides.clear()
    
    
    def test_create_profile_missing_required_fields(
        self,
        app,
        mock_technician_user
    ):
        """Test campos obligatorios faltantes"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        payload = {
            "specializations": ["gps_installation"]
            # Falta sena_certification_number
        }
        
        client = TestClient(app)
        response = client.post(
            "/technicians/me/profile",
            json=payload,
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 422
        
        app.dependency_overrides.clear()


# ============================================
# TESTS: Búsqueda avanzada
# ============================================

class TestSearchEndpoints:
    """Tests para endpoints de búsqueda"""
    
    def test_get_specializations(self, app):
        """Test obtener especializaciones disponibles"""
        client = TestClient(app)
        response = client.get("/technicians/search/specializations")
        
        assert response.status_code == 200
        data = response.json()
        assert "specializations" in data
        assert len(data["specializations"]) > 0
    
    
    def test_get_top_rated(self, app, mock_technician_user, monkeypatch):
        """Test obtener técnicos mejor calificados"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        async def mock_list(*args, **kwargs):
            return {
                "technicians": [
                    {
                        "id": "11111111-1111-1111-1111-111111111111",
                        "user_id": "11111111-1111-1111-1111-111111111111",
                        "full_name": "Técnico 1",
                        "average_rating": Decimal("4.9"),
                        "total_services": 100,
                        "experience_years": 5,
                        "service_radius_km": 25,
                        "specializations": ["gps_installation"],
                        "is_available": True,
                        "is_verified": True,
                        "created_at": datetime.utcnow().isoformat(),
                        "updated_at": datetime.utcnow().isoformat(),
                        "city": "Medellín"
                    }
                ],
                "total": 1,
                "page": 1,
                "page_size": 5,
                "total_pages": 1
            }
        
        monkeypatch.setattr(technician_service, "list_technicians", mock_list)
        
        client = TestClient(app)
        response = client.get(
            "/technicians/top-rated?limit=5",
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert len(data["technicians"]) > 0


# ============================================
# TESTS: Paginación
# ============================================

class TestTechnicianPagination:
    """Tests de paginación"""
    
    def test_pagination_first_page(self, app, monkeypatch):
        """Test primera página"""
        async def mock_list(*args, **kwargs):
            return {
                "technicians": [
                    {
                        "id": f"00000000-0000-0000-0000-00000000000{i}",
                        "user_id": f"00000000-0000-0000-0000-00000000000{i}",
                        "experience_years": 3,
                        "service_radius_km": 20,
                        "is_available": True,
                        "is_verified": True,
                        "average_rating": Decimal("4.8"),
                        "total_services": 10,
                        "created_at": datetime.utcnow(),
                        "updated_at": datetime.utcnow()
                    }
                    for i in range(10)
                ],
                "total": 25,
                "page": 1,
                "page_size": 10,
                "total_pages": 3
            }
        
        monkeypatch.setattr(technician_service, "list_technicians", mock_list)
        
        client = TestClient(app)
        response = client.get("/technicians?page=1&page_size=10")
        
        assert response.status_code == 200
        data = response.json()
        assert data["page"] == 1
        assert data["total"] == 25
    
    
    def test_pagination_invalid_page(self, app):
        """Test página inválida"""
        client = TestClient(app)
        response = client.get("/technicians?page=0")
        
        assert response.status_code == 422


# ============================================
# TESTS: Edge cases
# ============================================

class TestTechnicianEdgeCases:
    """Tests de casos límite"""
    
    def test_get_nonexistent_technician_public(self, app, monkeypatch):
        """Test obtener técnico que no existe"""
        async def mock_get(*args, **kwargs):
            raise HTTPException(404, "Técnico no encontrado")
        
        monkeypatch.setattr(technician_service, "get_technician_by_user_id", mock_get)
        
        client = TestClient(app)
        response = client.get("/technicians/00000000-0000-0000-0000-000000000000/public")
        
        assert response.status_code == 404
    
    
    def test_update_profile_without_changes(
        self,
        app,
        mock_technician_user,
        mock_technician_profile,
        monkeypatch
    ):
        """Test actualizar perfil sin cambios"""
        app.dependency_overrides[get_current_user] = override_get_current_user(mock_technician_user)
        
        async def mock_update(*args, **kwargs):
            return mock_technician_profile
        
        monkeypatch.setattr(technician_service, "update_technician_profile", mock_update)
        
        client = TestClient(app)
        response = client.patch(
            "/technicians/me",
            json={},
            headers={"Authorization": f"Bearer {get_token(mock_technician_user)}"}
        )
        
        assert response.status_code == 200
        
        app.dependency_overrides.clear()


# Comando para ejecutar:
# pytest backend/tests/test_technicians.py -v --cov=app.api.technicians