import React, { useState, useEffect } from "react";
import api from "./api";

export default function PanicButton() {
  const [sosNumber, setSosNumber] = useState("");
  const [sosLog, setSosLog] = useState("No SOS sent yet.");
  const [policeInfo, setPoliceInfo] = useState(
    "Fetching nearest police station..."
  );
  const [hospitalInfo, setHospitalInfo] = useState(
    "Fetching nearest hospital..."
  );
  const [animating, setAnimating] = useState(false);

  // Fetch the saved emergency contact from MongoDB
  useEffect(() => {
    api.get("/api/emergency-contact")
      .then((res) => {
        setSosNumber(res.data.emergencyContact || "");
      })
      .catch((err) => {
        console.error("Error fetching emergency contact:", err);
      });
  }, []);

  // Save the emergency contact in MongoDB
  const saveNumber = async () => {
    const number = sosNumber.trim();

    if (!/^\+[1-9]\d{7,14}$/.test(number)) {
      alert("Enter a valid number with country code, e.g. +919876543210");
      return;
    }

    try {
      const res = await api.put("/api/emergency-contact", {
        emergencyContact: number
      });

      setSosNumber(res.data.emergencyContact);
      alert("Emergency contact saved successfully!");
    } catch (err) {
      console.error("Error saving emergency contact:", err);
      alert(err.response?.data?.message || "Could not save emergency contact.");
    }
  };

  // Send SOS through the AWS backend
  const sendSOS = async (lat, lng) => {
    if (!sosNumber) {
      alert("Please save your emergency contact first!");
      return;
    }

    if (!/^\+[1-9]\d{7,14}$/.test(sosNumber.trim())) {
      alert("Please enter a valid number in +countrycode format.");
      return;
    }

    const latitude = Number(lat);
    const longitude = Number(lng);
    const mapLink = `https://www.google.com/maps?q=${latitude},${longitude}`;

    setAnimating(true);

    try {
      const res = await api.post("/send-sms", {
        lat: latitude,
        lng: longitude
      });

      const time = new Date().toLocaleTimeString();

      setSosLog(
        <>
          🚨 SOS Alert Sent! <br />
          <strong>Time:</strong> {time} <br />
          <strong>Latitude:</strong> {latitude} <br />
          <strong>Longitude:</strong> {longitude} <br />
          <strong>SOS Number:</strong> {sosNumber} <br />
          <strong>Google Maps:</strong>{" "}
          <a href={mapLink} target="_blank" rel="noopener noreferrer">
            {mapLink}
          </a>
        </>
      );

      console.log("SOS response:", res.data);
      alert("SOS sent successfully!");
    } catch (err) {
      console.error("Error sending SOS:", err);
      alert(err.response?.data?.error || "Failed to send SOS.");
    } finally {
      setTimeout(() => setAnimating(false), 500);
    }
  };

const fetchNearby = async (lat, lng) => {
  try {
    const { data } = await api.post("/nearby", {
      lat: Number(lat),
      lng: Number(lng),
    });

    let police = data.elements.find(
      (e) => e.tags && e.tags.amenity === "police"
    );

    let hospital = data.elements.find(
      (e) => e.tags && e.tags.amenity === "hospital"
    );

    setPoliceInfo(
      police ? (
        <div className="contact-item">
          <strong>🚔 Police:</strong>{" "}
          {police.tags.name || "Nearest Police Station"} <br />
          📍{" "}
          <a
            href={`https://www.google.com/maps?q=${police.lat},${police.lon}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Map
          </a>
        </div>
      ) : (
        <div className="contact-item">
          🚔 <span style={{ color: "red" }}>Police</span>: Muradnagar Police
          Station
        </div>
      )
    );

    setHospitalInfo(
      hospital ? (
        <div className="contact-item">
          <strong>🏥 Hospital:</strong>{" "}
          {hospital.tags.name || "Nearest Hospital"} <br />
          📍{" "}
          <a
            href={`https://www.google.com/maps?q=${hospital.lat},${hospital.lon}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Map
          </a>
        </div>
      ) : (
        <div className="contact-item">🏥 No hospital found nearby.</div>
      )
    );
  } catch (err) {
    console.error("Nearby services error:", err.response?.data || err);
    setPoliceInfo("🚔 Could not fetch police station.");
    setHospitalInfo("🏥 Could not fetch hospital.");
  }
};


const handlePanic = () => {
  if (!navigator.geolocation) {
    alert("Geolocation not supported in this browser.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const accuracy = pos.coords.accuracy;

      console.log("Fresh location:", {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: accuracy
      });

      // Reject inaccurate location readings
      if (accuracy > 100) {
        alert(
          `Your location is not accurate enough. Current accuracy: ${Math.round(accuracy)} metres. Please enable Windows Location Services and try again.`
        );
        return;
      }

      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));

      sendSOS(lat, lng);
      fetchNearby(lat, lng);
    },
    (err) => {
      alert("Error getting location: " + err.message);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20000
    }
  );
};


  return (
    <div
      style={{
        margin: 0,
        fontFamily: "Outfit, sans-serif",
        background: "linear-gradient(135deg, #0f172a, #1e293b)",
        color: "#f1f5f9",
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "20px",
      }}
    >
      <h1
        style={{
          fontSize: "2rem",
          marginBottom: "10px",
          background: "linear-gradient(90deg, #ef4444, #f59e0b)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          fontWeight: 700,
        }}
      >
        🚨 Panic Button
      </h1>
      <p style={{ fontSize: "1rem", color: "#cbd5e1", marginBottom: "20px" }}>
        Press the button to send SOS with your live location automatically to
        your SOS number and emergency contacts.
      </p>

      <input
        type="tel"
        value={sosNumber}
        onChange={(e) => setSosNumber(e.target.value)}
        placeholder="Enter SOS Number (+countrycode)"
        style={{
          padding: "12px",
          borderRadius: "10px",
          border: "none",
          width: "200px",
          marginBottom: "15px",
          fontSize: "1rem",
          background: "rgba(255,255,255,0.08)",
          color: "#f1f5f9",
          textAlign: "center",
        }}
      />
      <button
        onClick={saveNumber}
        style={{
          padding: "10px 20px",
          border: "none",
          borderRadius: "25px",
          background: "linear-gradient(90deg,#06b6d4,#7c3aed)",
          color: "#fff",
          fontWeight: "bold",
          cursor: "pointer",
          marginBottom: "20px",
          transition: "0.3s",
        }}
      >
        Save Number
      </button>

      <button
        onClick={handlePanic}
        style={{
          width: "180px",
          height: "180px",
          borderRadius: "50%",
          background: "radial-gradient(circle at top left, #ef4444, #dc2626)",
          border: "none",
          color: "white",
          fontSize: "2rem",
          fontWeight: "bold",
          cursor: "pointer",
          boxShadow: "0 0 30px rgba(239, 68, 68, 0.8)",
          transform: animating ? "scale(1.2)" : "scale(1)",
          transition: "transform 0.2s ease, box-shadow 0.2s ease",
          animation: "pulse 1.5s infinite",
        }}
      >
        SOS
      </button>

      <div
        style={{
          marginTop: "25px",
          background: "rgba(255,255,255,0.08)",
          borderRadius: "14px",
          padding: "20px",
          maxWidth: "600px",
          width: "90%",
          fontSize: "0.95rem",
          textAlign: "left",
          lineHeight: 1.5,
          boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
        }}
      >
        {sosLog}
      </div>

      <div
        style={{
          marginTop: "25px",
          background: "rgba(255,255,255,0.08)",
          borderRadius: "14px",
          padding: "20px",
          maxWidth: "600px",
          width: "90%",
          fontSize: "0.95rem",
          textAlign: "left",
          lineHeight: 1.5,
          boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
        }}
      >
        <h3 style={{color:"#a2a2f6"}}>📞 Nearest Emergency Contacts</h3>
        <div>{policeInfo}</div>
        <div>{hospitalInfo}</div>
      </div>

      <footer
        style={{ marginTop: "30px", fontSize: "0.8rem", color: "#94a3b8" }}
      >
        © 2025 Smart Tourist Safety System
      </footer>

      <style>{`
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

// just checking its working or not
