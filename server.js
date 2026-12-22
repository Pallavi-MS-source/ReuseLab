var express = require('express');
var mysql = require('mysql');

var app = express();

// MySQL Database Connection
var con = mysql.createConnection({
    host: "127.0.0.1",
    user: "root",
    password: "",
    database: "reuse",
    port: 3306
});

// Connect to MySQL
con.connect(function(err) {
    if (err) {
        console.log("Database Connection Failed!");
        console.log(err);
        return;
    }

    console.log("Database Connected Successfully!");
});

// Home Page
app.get('/', function(req, res) {
    res.send("<h1>Welcome to ReuseLab</h1><p>Project Component Reuse Exchange</p>");
});

// Test Database
app.get('/test', function(req, res) {
    con.query("SELECT * FROM components", function(err, result) {
        if (err) {
            return res.send("Database query failed: " + err.message);
        }

        res.json(result);
    });
});

// Start Server
app.listen(3000, function() {
    console.log("ReuseLab Server Started!");
    console.log("Open http://localhost:3000");
});