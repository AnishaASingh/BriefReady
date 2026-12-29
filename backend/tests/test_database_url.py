from app.core.config import Settings


def test_railway_mysql_url_normalized_to_pymysql():
    raw = "mysql://railway_user:p%40ss%2Fword@centerbeam.proxy.rlwy.net:41234/railway"
    s = Settings(_env_file=None, database_url=raw)
    assert s.sqlalchemy_database_uri == (
        "mysql+pymysql://railway_user:p%40ss%2Fword@centerbeam.proxy.rlwy.net:41234/railway?charset=utf8mb4"
    )


def test_uppercase_and_mysqldb_and_quoted_urls_normalized():
    s_upper = Settings(_env_file=None, database_url="MYSQL://u:p@host.example:3306/appdb")
    assert s_upper.sqlalchemy_database_uri == "mysql+pymysql://u:p@host.example:3306/appdb?charset=utf8mb4"

    s_mysqldb = Settings(
        _env_file=None,
        database_url='"mysql+mysqldb://u:p@host.example:3306/appdb?ssl_mode=REQUIRED"',
    )
    assert s_mysqldb.sqlalchemy_database_uri == (
        "mysql+pymysql://u:p@host.example:3306/appdb?ssl_mode=REQUIRED&charset=utf8mb4"
    )

    s_conn = Settings(
        _env_file=None,
        database_url="mysql+mysqlconnector://u:p@host.example:3306/appdb?charset=utf8mb4&connect_timeout=10",
    )
    assert s_conn.sqlalchemy_database_uri == (
        "mysql+pymysql://u:p@host.example:3306/appdb?charset=utf8mb4&connect_timeout=10"
    )


def test_existing_pymysql_url_and_query_params_preserved():
    raw = "mysql+pymysql://u:p@host.example:3306/appdb?ssl_verify_cert=true&charset=utf8mb4"
    s = Settings(_env_file=None, database_url=raw)
    assert s.sqlalchemy_database_uri == raw


def test_local_mysql_env_vars_continue_working():
    s = Settings(
        _env_file=None,
        mysql_host="127.0.0.1",
        mysql_port=3306,
        mysql_user="root",
        mysql_password="p@s",
        mysql_database="briefready",
    )
    assert s.sqlalchemy_database_uri == "mysql+pymysql://root:p%40s@127.0.0.1:3306/briefready?charset=utf8mb4"


def test_cors_origins_strip_trailing_slashes_and_whitespace():
    s = Settings(
        _env_file=None,
        cors_origins=" https://briefready-snrh.onrender.com/ , http://localhost:5173/ , ",
    )
    assert s.cors_origin_list == [
        "https://briefready-snrh.onrender.com",
        "http://localhost:5173",
    ]
